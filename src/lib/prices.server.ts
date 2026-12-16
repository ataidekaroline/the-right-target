import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { STORES, aliexpressAllowed, canonicalOfferUrl, isProductUrl, storeForUrl, webSearches, parseBRL, matchesProduct, sortedOffers, aliexpressSearchUrl, confirmTwice, searchVariants, isValidProductTitle, passesPriceFloor, type Offer, type Product, type Listing } from './monitor';
import { z } from 'zod';
import { shopeeConfigured, shopeeOffers } from './shopee.server';
import { notifyPriceAlert } from './alerts.server';
const resultSchema = z.object({ organic: z.array(z.object({ title: z.string(), link: z.string(), snippet: z.string().optional(), imageUrl: z.string().optional() })).optional() });
// Searches share a small queue and wait out the service's rate limit.
let serperActive = 0; const serperWaiting: (() => void)[] = [];
export async function serperSearch(query: string): Promise<z.infer<typeof resultSchema>> {
  // The owner's own key, when saved, goes straight to Serper; otherwise the connector gateway credentials are used.
  const ownKey = (process.env['SERPER_API_KEY'] ?? '').trim(); const apiKey = (process.env['UDC_SERPER_API_KEY'] ?? '').trim(); const gatewayKey = (process.env['LOVABLE_API_KEY'] ?? '').trim();
  if (!ownKey && (!apiKey || !gatewayKey)) throw new Error('Conecte o Serper para iniciar as buscas.');
  const endpoint = ownKey ? 'https://google.serper.dev/search' : 'https://connector-gateway.lovable.dev/udc_serper/search';
  const auth: Record<string, string> = ownKey ? { 'X-API-KEY': ownKey } : { Authorization: `Bearer ${gatewayKey}`, 'X-Connection-Api-Key': apiKey };
  if (serperActive >= 4) await new Promise<void>(resolve => serperWaiting.push(resolve)); else serperActive++;
  try {
    for (let attempt = 0; ; attempt++) {
      const response = await fetch(endpoint, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ q: query, gl: 'br', hl: 'pt-br', num: 10 }), signal: AbortSignal.timeout(18000) });
      if (response.status === 429 && attempt < 3) { await response.body?.cancel(); await new Promise(resolve => setTimeout(resolve, 1500 * (attempt + 1))); continue; }
      if (!response.ok) { const body = await response.text(); console.error(`Serper [${response.status}]: ${body}`); throw new Error(`A pesquisa do Serper falhou (${response.status}). Confira a conexão e o saldo do serviço.`); }
      return resultSchema.parse(await response.json());
    }
  } finally { const next = serperWaiting.shift(); if (next) next(); else serperActive--; }
}
async function resolveUrl(link: string): Promise<string | null> {
  if (isProductUrl(link)) return link;
  try {
    const u = new URL(link);
    if (u.hostname !== 'www.google.com' || u.pathname !== '/goto') return null;
    const response = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(6000) });
    const location = response.headers.get('location');
    await response.body?.cancel();
    if (location && isProductUrl(location)) return location;
    return null;
  } catch { return null; }
}
const DEFAULT_CONDITION = 'Preço informado pela loja · confirme pagamento';
type PageOffer = { price: number; original: number | null; image: string | null; name: string; condition: string };
function decodeEntities(text: string): string {
  const point = (code: number) => code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ' ';
  return text.replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => point(parseInt(hex, 16))).replace(/&#(\d+);/g, (_, dec: string) => point(Number(dec))).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}
function metaContent(html: string, property: string): string | null {
  const tag = new RegExp(`<meta[^>]+(?:property|name)=["']${property}["'][^>]*>`, 'i').exec(html)?.[0];
  const content = tag ? /content=["']([^"']*)["']/i.exec(tag)?.[1] : undefined;
  return content ? decodeEntities(content) : null;
}
const samePath = (a: string, b: string) => { try { return new URL(a, b).pathname.replace(/\/$/, '') === new URL(b).pathname.replace(/\/$/, ''); } catch { return false; } };
// A Pix label counts only right next to the price it describes.
function pixNear(html: string, index: number): boolean { return index >= 0 && /\bpix\b/i.test(html.slice(index, index + 700).replace(/<[^>]+>/g, ' ')); }
// Stores without a readable JSON-LD product: Amazon, Nuvemshop (Guerra Digital), and microdata or OpenGraph pages (Gigantec, Patoloco, FGTEC).
// The page must name itself as the requested link and show stock; a price alone is never enough.
const brl = (text: string | undefined): number | null => { const m = /R\$\s*([\d.]+),(\d{2})/.exec((text ?? '').replace(/&nbsp;|\u00a0/g, ' ')); const value = m?.[1] && m[2] ? Number(`${m[1].replace(/\./g, '')}.${m[2]}`) : NaN; return Number.isFinite(value) && value > 0 ? value : null; };
// Amazon's price to pay comes first; the struck "De:" price is only ever the original price, never the current one.
export function amazonPrices(html: string): { price: number; original: number | null } | null {
  const core = html.indexOf('id="corePriceDisplay_desktop_feature_div"'); const block = core < 0 ? '' : html.slice(core, core + 9000);
  const whole = (text: string) => { const m = /a-price-whole">([\d.]+)<[\s\S]{0,160}?a-price-fraction">(\d{2})</.exec(text); return m?.[1] && m[2] ? Number(`${m[1].replace(/\./g, '')}.${m[2]}`) : null; };
  const pay = block.search(/class="[^"]*\b(?:priceToPay|apexPriceToPay)\b/); const paying = pay < 0 ? '' : block.slice(pay, pay + 1200);
  let price = pay < 0 ? null : whole(paying) ?? brl(/a-offscreen">([^<]+)</.exec(paying)?.[1]);
  const alt = html.indexOf('id="corePrice_feature_div"'); const second = alt < 0 ? '' : html.slice(alt, alt + 6000);
  if (!price) price = brl(/class="a-price(?![^"]*a-text-price)[^"]*"[^>]*>\s*<span[^>]*class="a-offscreen"[^>]*>([^<]+)</.exec(second)?.[1]);
  // Older layouts carry no priceToPay marker; struck prices never use a-price-whole, so the first one is still the price to pay.
  if (!price) price = whole(block);
  if (!price || price <= 0) return null;
  const struck = (text: string) => brl(/data-a-strike="true"[\s\S]{0,200}?a-offscreen">([^<]+)</.exec(text)?.[1]) ?? brl(/class="[^"]*\bbasisPrice\b[^"]*"[\s\S]{0,400}?a-offscreen">([^<]+)</.exec(text)?.[1]);
  const original = struck(block) ?? struck(second);
  return { price, original: original && original > price ? original : null };
}
export function extractMarkupOffer(html: string, term: string, url: string, direct = false): PageOffer | null {
  const store = storeForUrl(url); if (!store || !isProductUrl(url)) return null;
  if (store === 'Amazon BR') {
    const asin = /\/(?:dp|gp\/product)\/([A-Z0-9]{10})/.exec(new URL(url).pathname)?.[1]; const title = /id="productTitle"[^>]*>([^<]+)</.exec(html)?.[1];
    const canonical = /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1] ?? '';
    const core = html.indexOf('id="corePriceDisplay_desktop_feature_div"'); const stock = html.indexOf('id="availability"');
    if (!asin || !title || core < 0 || stock < 0 || !canonical.includes(`/dp/${asin}`) || !(direct || matchesProduct(term, decodeEntities(title)))) return null;
    // Some pages swap "Em estoque" for a delivery notice; the buy button then proves the offer can be bought.
    const availability = html.slice(stock, stock + 1500).replace(/<[^>]+>/g, ' ');
    if (/n[aã]o dispon[ií]vel|indispon[ií]vel/i.test(availability) || !(/em estoque/i.test(availability) || /<input[^>]+id="add-to-cart-button"/.test(html))) return null;
    const prices = amazonPrices(html); if (!prices) return null; const { price, original } = prices; const promo = original ? ' · preço promocional à vista' : ' · confirme pagamento';
    const merchant = html.indexOf('odf-feature-text-desktop-merchant-info'); const seller = merchant < 0 ? '' : html.slice(merchant, merchant + 900).replace(/^[^>]*>/, '').replace(/<[^>]+>/g, ' ');
    return { price, original, image: /\ssrc="(https:[^"]+)"/.exec(/<img[^>]+id="landingImage"[^>]*>/.exec(html)?.[0] ?? '')?.[1] ?? null, name: decodeEntities(title), condition: /Amazon\.com\.br/.test(seller) ? `${AMAZON_OWN}${promo}` : `Vendido por parceiro na Amazon${original ? ' · preço promocional à vista' : ''} · confirme vendedor e pagamento` };
  }
  const name = metaContent(html, 'og:title'); const self = metaContent(html, 'og:url') ?? /<link[^>]+rel=["']canonical["'][^>]*href=["']([^"']+)["']/i.exec(html)?.[1] ?? null;
  if (!name || !self || storeForUrl(self) !== store || !samePath(self, url) || !(direct || matchesProduct(term, name))) return null;
  const image = metaContent(html, 'og:image');
  const variants = /LS\.variants\s*=\s*(\[.*?\]);/.exec(html)?.[1];
  if (variants) {
    let parsed: { available: boolean; price_number: number }[];
    try { parsed = z.array(z.object({ available: z.boolean(), price_number: z.number().positive() })).parse(JSON.parse(variants)); } catch { return null; }
    const list = parsed.filter(v => v.available).map(v => v.price_number).sort((a, b) => a - b)[0]; if (!list) return null;
    const shown = /id="price_display"[^>]*data-product-price="(\d+)"/.exec(html); const price = shown?.[1] ? Number(shown[1]) / 100 : list;
    const pix = !!shown && price < list && pixNear(html, shown.index);
    return price > 0 ? { price, original: pix ? list : null, image, name, condition: pix ? 'À vista no Pix' : DEFAULT_CONDITION } : null;
  }
  const attr = (tag: string | undefined, key: string) => tag ? new RegExp(`${key}=["']([^"']+)["']`, 'i').exec(tag)?.[1] ?? '' : '';
  const availability = attr(/<[^>]+itemprop=["']availability["'][^>]*>/i.exec(html)?.[0], 'href') || attr(/<[^>]+itemprop=["']availability["'][^>]*>/i.exec(html)?.[0], 'content') || metaContent(html, 'product:availability') || '';
  const stockClass = /class=["']([^"']*\bstock\b[^"']*)["'][^>]*title=["']Disponibilidade["']/i.exec(html)?.[1]?.split(/\s+/) ?? [];
  if (/OutOfStock|SoldOut|Discontinued|out of stock|oos/i.test(availability) || stockClass.includes('unavailable')) return null;
  if (!/InStock|in stock|instock/i.test(availability) && !stockClass.includes('available')) return null;
  const micro = /<[^>]+itemprop=["']price["'][^>]*>/i.exec(html); const microPrice = Number(attr(micro?.[0], 'content'));
  if (micro && Number.isFinite(microPrice) && microPrice > 0) return { price: microPrice, original: null, image, name, condition: pixNear(html, micro.index) ? 'À vista no Pix' : DEFAULT_CONDITION };
  const price = Number(metaContent(html, 'product:price:amount'));
  if (metaContent(html, 'product:price:currency') !== 'BRL' || !Number.isFinite(price) || price <= 0) return null;
  return { price, original: null, image, name, condition: DEFAULT_CONDITION };
}
const AMAZON_OWN = 'Vendido e entregue por Amazon.com.br'; const MAGALU_OWN = 'Vendido e entregue por Magalu';
export function extractJsonOffer(html: string, term: string, url: string, direct = false): PageOffer | null {
  if (!isProductUrl(url)) return null;
  if (storeForUrl(url) === 'Pichau') {
    const schema = z.object({ name: z.string(), url_key: z.string(), stock_status: z.string(), image: z.object({ url: z.string() }).optional(), pichau_prices: z.object({ avista: z.number().positive(), avista_method: z.string(), final_price: z.number().positive() }) });
    for (const match of html.matchAll(/self\.__next_f\.push\((\[[\s\S]*?)\)<\/script>/g)) {
      try {
        const chunk: unknown = JSON.parse(match[1] ?? '[]');
        if (!Array.isArray(chunk) || typeof chunk[1] !== 'string') continue;
        const text = chunk[1];
        for (const marker of text.matchAll(/"product":\s*\{/g)) {
          const start = (marker.index ?? 0) + marker[0].length - 1;
          let depth = 0; let quoted = false; let escaped = false;
          for (let end = start; end < text.length; end++) {
            const char = text[end];
            if (escaped) { escaped = false; continue; }
            if (quoted && char === '\\') { escaped = true; continue; }
            if (char === '"') { quoted = !quoted; continue; }
            if (quoted) continue;
            if (char === '{') depth++;
            if (char === '}' && --depth === 0) {
              const parsed = schema.safeParse(JSON.parse(text.slice(start, end + 1)));
              if (parsed.success && new URL(url).pathname.replace(/\/$/, '') === `/${parsed.data.url_key}` && (direct || matchesProduct(term, parsed.data.name))) {
                const p = parsed.data;
                if (p.stock_status !== 'IN_STOCK') return null;
                const pix = p.pichau_prices.avista_method.toUpperCase() === 'PIX';
                return { price: pix ? p.pichau_prices.avista : p.pichau_prices.final_price, original: null, image: p.image?.url ?? null, name: p.name, condition: pix ? 'À vista no Pix' : 'Preço informado pela loja · confirme pagamento' };
              }
              break;
            }
          }
        }
      } catch { continue; }
    }
  }
  if (storeForUrl(url) === 'KaBuM!') {
    const nextData = /<script[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i.exec(html);
    try {
      const schema = z.object({ props: z.object({ pageProps: z.object({ product: z.object({ id: z.number(), title: z.string(), available: z.boolean(), thumbnail: z.string().optional(), prices: z.object({ price: z.number().positive(), priceWithDiscount: z.number().positive(), discountPercentage: z.number().optional() }) }) }) }) });
      const result = schema.safeParse(JSON.parse(nextData?.[1] ?? '{}'));
      if (result.success) {
        const p = result.data.props.pageProps.product;
        if (p.available && new URL(url).pathname.startsWith(`/produto/${p.id}/`) && (direct || matchesProduct(term, p.title))) {
          const pix = /à vista no PIX/i.test(html.replace(/<[^>]+>/g, ''));
          return { price: pix ? p.prices.priceWithDiscount : p.prices.price, original: pix && p.prices.price > p.prices.priceWithDiscount ? p.prices.price : null, image: p.thumbnail ?? null, name: p.title, condition: pix ? `${p.prices.discountPercentage ? `${p.prices.discountPercentage}% OFF · ` : ''}À vista no Pix` : 'Preço informado pela loja · confirme pagamento' };
        }
      }
    } catch { /* Fall back only to a matching structured product. */ }
  }
  const scripts = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const script of scripts) {
    try {
      const parsed: unknown = JSON.parse(script[1] ?? '');
      const queue: unknown[] = Array.isArray(parsed) ? [...parsed] : [parsed];
      for (let i = 0; i < queue.length && i < 40; i++) {
        const node = queue[i]; if (!node || typeof node !== 'object') continue;
        const row = node as Record<string, unknown>;
        if (Array.isArray(row['@graph'])) queue.push(...row['@graph']);
        // Inpower's structured data says "in stock" even for products it cannot sell; its own purchase flag decides.
        if (storeForUrl(url) === 'Inpower' && /"IsPurchasable":(true|false)/.exec(html)?.[1] !== 'true') return null;
        if (row['@type'] === 'Product' && typeof row['name'] === 'string' && (direct || matchesProduct(term, row['name'])) && row['offers']) {
          const offers = Array.isArray(row['offers']) ? row['offers'] : [row['offers']];
          for (const offer of offers) {
            if (!offer || typeof offer !== 'object') continue;
            const o = offer as Record<string, unknown>; const currency = o['priceCurrency'];
            if (currency !== 'BRL' || /OutOfStock|SoldOut|Discontinued/i.test(String(o['availability'] ?? ''))) continue;
            // An aggregate offer is in stock only if one of its offers is.
            const nested = Array.isArray(o['offers']) ? o['offers'] : [];
            if (nested.length && nested.every(n => /OutOfStock|SoldOut|Discontinued/i.test(String((n as Record<string, unknown> | null)?.['availability'] ?? '')))) continue;
            const declaredUrl = o['url'] ?? row['url'];
            if (typeof declaredUrl === 'string') {
              try { const declared = new URL(declaredUrl); const actual = new URL(url); if (storeForUrl(declaredUrl) !== storeForUrl(url) || declared.pathname.replace(/\/$/, '') !== actual.pathname.replace(/\/$/, '')) continue; } catch { continue; }
            }
            const price = Number(o['price'] ?? o['lowPrice']);
            if (!Number.isFinite(price) || price <= 0) continue;
            const rawImage = row['image']; const image = typeof rawImage === 'string' ? rawImage : Array.isArray(rawImage) && typeof rawImage[0] === 'string' ? rawImage[0] : null;
            if (storeForUrl(url) === 'TerabyteShop') {
              const block = /<p[^>]*id=["']valVista["'][^>]*>([\s\S]*?)<\/p>([\s\S]{0,600})/i.exec(html);
              const visiblePrice = parseBRL((block?.[1] ?? '').replace(/<[^>]+>/g, ' '));
              if (visiblePrice === price && /\bpix\b/i.test(block?.[2] ?? '')) return { price, original: null, image, name: row['name'], condition: 'À vista no Pix' };
            }
            if (storeForUrl(url) === 'Magalu') {
              // Magalu is a marketplace: the seller is always named, and `collectOffers` keeps partner sellers only for books.
              const label = /Vendido (e entregue )?por\s*<span[^>]*>([^<]+)<\/span>(?:\s*e entregue por\s*<span[^>]*>([^<]+)<)?/i.exec(html); const seller = decodeEntities(label?.[2] ?? '');
              if (!label || !seller) return null;
              const magalu = /^(magalu|magazine luiza)$/i;
              if (label[1] && magalu.test(seller)) return { price, original: null, image, name: row['name'], condition: `${MAGALU_OWN} · confirme pagamento` };
              if (magalu.test(seller)) return null;
              return { price, original: null, image, name: row['name'], condition: `Vendido por ${seller.slice(0, 60)} no Magalu${magalu.test((label[3] ?? '').trim()) ? ' · entregue por Magalu' : ''} · confirme vendedor e pagamento` };
            }
            return { price, original: null, image, name: row['name'], condition: DEFAULT_CONDITION };
          }
        }
      }
    } catch { continue; }
  }
  return extractMarkupOffer(html, term, url, direct);
}
const STORE_SEARCH_PAGES = ['https://www.pichau.com.br/search?q=', 'https://www.terabyteshop.com.br/busca?str='];
async function scrapeStorePage(url: string, kind: 'product' | 'aliexpress' | 'storeSearch' = 'product'): Promise<string | null> {
  const key = process.env['FIRECRAWL_API_KEY']; const gatewayKey = process.env['LOVABLE_API_KEY']; const aliexpressSearch = kind === 'aliexpress';
  const allowed = kind === 'aliexpress' ? url.startsWith('https://pt.aliexpress.com/w/wholesale-') : kind === 'storeSearch' ? STORE_SEARCH_PAGES.some(prefix => url.startsWith(prefix)) : isProductUrl(url);
  if (!key || !gatewayKey || !allowed) return null;
  const response = await fetch('https://connector-gateway.lovable.dev/firecrawl/v2/scrape', {
    method: 'POST', headers: { Authorization: `Bearer ${gatewayKey}`, 'X-Connection-Api-Key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, formats: ['rawHtml'], onlyMainContent: false, maxAge: 0, ...(aliexpressSearch ? { location: { country: 'BR', languages: ['pt-BR'] }, headers: { Cookie: ALI_COOKIE } } : {}) }), signal: AbortSignal.timeout(kind === 'product' ? 25000 : 45000),
  });
  if (!response.ok) { const body = await response.text(); console.error(`Firecrawl [${response.status}]: ${body}`); throw new Error(`Leitura da loja indisponível (${response.status}).`); }
  const result = z.object({ success: z.boolean(), data: z.object({ rawHtml: z.string().optional() }).optional() }).parse(await response.json());
  return result.success ? result.data?.rawHtml?.slice(0, kind === 'product' ? 2000000 : 3000000) ?? null : null;
}
const ALI_COOKIE = 'aep_usuc_f=site=bra&c_tp=BRL&region=BR&b_locale=pt_BR; intl_locale=pt_BR';
const ALI_NOTE = 'preço anunciado; confirme variação, impostos e frete';
const ALI_MIN_RATING = 4.6;
// A listing needs the Choice, Marcas+ or official-store badge, or a rating shown of 4.6 or more; a rating shown below 4.6 or none at all without a badge blocks it. Listings shipped from Brazil follow the same rule. Returns the listing's label or null.
export function aliexpressTrust(item: { badge: 'Marcas+' | 'Choice' | 'Loja Oficial' | null; rating: number | null; sales: number; local?: boolean }): string | null {
  if (item.rating !== null && item.rating < ALI_MIN_RATING) return null;
  const origin = item.local ? 'Do Brasil · ' : '';
  if (item.badge) return `${item.badge} · ${origin}${ALI_NOTE}`;
  if (item.rating === null) return null;
  const sales = item.sales > 0 ? ` · ${item.sales >= 1000 ? `${Math.floor(item.sales / 1000)} mil+` : item.sales} vendas` : '';
  return `Vendedor bem avaliado · nota ${item.rating.toFixed(1).replace('.', ',')}${sales} · ${origin}${ALI_NOTE}`;
}
function aliSales(trade: { realTradeCount?: string | undefined; tradeDesc?: string | undefined } | undefined): number {
  if (trade?.realTradeCount && /^\d+$/.test(trade.realTradeCount)) return Number(trade.realTradeCount);
  const match = /([\d.,]+)\s*(k|mil)?/i.exec(trade?.tradeDesc ?? ''); if (!match?.[1]) return 0;
  const value = Number(match[1].replace(/\./g, '').replace(',', '.')); return Number.isFinite(value) ? value * (match[2] ? 1000 : 1) : 0;
}
const aliItemId = (url: string) => /\/item\/(\d+)\.html/.exec(url)?.[1] ?? null;
function balancedJson(text: string, start: number): string | null {
  let depth = 0; let quoted = false; let escaped = false;
  for (let end = start; end < text.length; end++) {
    const char = text[end];
    if (escaped) { escaped = false; continue; }
    if (quoted && char === '\\') { escaped = true; continue; }
    if (char === '"') { quoted = !quoted; continue; }
    if (quoted) continue;
    if (char === '{') depth++;
    if (char === '}' && --depth === 0) return text.slice(start, end + 1);
  }
  return null;
}
const aliPage = z.object({ data: z.object({ root: z.object({ fields: z.object({ mods: z.object({ itemList: z.object({ content: z.array(z.unknown()) }).optional() }) }) }) }) });
const aliItem = z.object({ productId: z.string().regex(/^\d+$/), title: z.object({ displayTitle: z.string() }), prices: z.object({ salePrice: z.object({ currencyCode: z.string(), minPrice: z.number().positive() }) }), image: z.object({ imgUrl: z.string() }).optional(), sellingPoints: z.array(z.object({ sellingPointTagId: z.string().optional(), tagContent: z.object({ tagText: z.string().optional() }).optional() })).optional(), evaluation: z.object({ starRating: z.number().optional() }).optional(), trade: z.object({ realTradeCount: z.string().optional(), tradeDesc: z.string().optional() }).optional() });
// Returns null when the page is not a readable search result; only listings in BRL that `aliexpressTrust` accepts are kept, cheapest first.
// Listings the user linked directly skip the price filters, never the trust rule.
export function parseAliexpressOffers(html: string, term: string, floor = 0, directUrls: string[] = []): Offer[] | null {
  const direct = new Set(directUrls.map(aliItemId).filter((id): id is string => !!id));
  const marker = /_init_data_\s*=\s*\{\s*data:\s*/.exec(html); if (!marker) return null;
  const raw = balancedJson(html, marker.index + marker[0].length); if (!raw) return null;
  let page: z.infer<typeof aliPage>;
  try { const parsed = aliPage.safeParse(JSON.parse(raw)); if (!parsed.success) return null; page = parsed.data; } catch { return null; }
  const offers = (page.data.root.fields.mods.itemList?.content ?? []).flatMap((item): Offer[] => {
    const parsed = aliItem.safeParse(item); if (!parsed.success) return [];
    const i = parsed.data;
    const tags = new Set(i.sellingPoints?.map(s => s.sellingPointTagId));
    const trust = aliexpressTrust({ badge: tags.has('common_brand_plus_atm') ? 'Marcas+' : tags.has('choice_atm') ? 'Choice' : i.sellingPoints?.some(point => /loja oficial|official store/i.test(point.tagContent?.tagText ?? '')) ? 'Loja Oficial' : null, rating: i.evaluation?.starRating ?? null, sales: aliSales(i.trade), local: !!i.sellingPoints?.some(point => /\bdo brasil\b/i.test(point.tagContent?.tagText ?? '')) });
    if (i.prices.salePrice.currencyCode !== 'BRL' || !trust || !(direct.has(i.productId) || matchesProduct(term, i.title.displayTitle))) return [];
    return [{ title: i.title.displayTitle, store: 'AliExpress', price: i.prices.salePrice.minPrice, original_price: null, payment_condition: trust, url: `https://pt.aliexpress.com/item/${i.productId}.html`, image_url: i.image ? (i.image.imgUrl.startsWith('//') ? `https:${i.image.imgUrl}` : i.image.imgUrl) : null }];
  });
  // Listings show their cheapest variation, so far-below-typical prices are accessories or parts.
  const prices = offers.map(o => o.price).sort((a, b) => a - b); const median = prices[Math.floor(prices.length / 2)] ?? 0;
  const chosen = sortedOffers(offers.filter(o => direct.has(aliItemId(o.url) ?? '')));
  return sortedOffers([...chosen, ...sortedOffers(offers.filter(o => !direct.has(aliItemId(o.url) ?? '') && o.price >= Math.max(floor, median * 0.6)))].slice(0, Math.max(4, chosen.length)));
}
async function aliexpressOffers(term: string, floor: number, directUrls: string[] = []): Promise<{ offers: Offer[]; status: string }> {
  const url = aliexpressSearchUrl(term); let offers: Offer[] | null = null;
  // The search page sometimes answers a back-to-back request with a challenge, so it gets one more try.
  for (let attempt = 0; attempt < 2 && !offers; attempt++) {
    if (attempt) await new Promise(resolve => setTimeout(resolve, 2000));
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(12000), headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', Accept: 'text/html', 'Accept-Language': 'pt-BR,pt;q=0.9', Cookie: ALI_COOKIE } });
      if (response.ok) offers = parseAliexpressOffers((await response.text()).slice(0, 3000000), term, floor, directUrls); else await response.body?.cancel();
    } catch { /* Falls back to the page reader below. */ }
  }
  if (!offers) {
    try { const html = await scrapeStorePage(url, 'aliexpress'); offers = html ? parseAliexpressOffers(html, term, floor, directUrls) : null; }
    catch (error) { console.error('Leitura AliExpress:', error); }
  }
  return { offers: offers ?? [], status: `AliExpress: ${offers?.length ? `${offers.length} oferta(s) confirmada(s)` : offers ? 'sem oferta aceita' : 'acesso ou preço não confirmado'}` };
}
const searchWords = (term: string) => term.replace(/\([^)]*\bou\b[^)]*\)/gi, ' ').replace(/[()"”]/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 8).join(' ');
const pichauItem = z.object({ name: z.string(), url_key: z.string().min(5), stock_status: z.string(), image: z.object({ url: z.string() }).nullish(), pichau_prices: z.object({ avista: z.number().positive(), avista_method: z.string(), final_price: z.number().positive() }) });
// Pichau's own search lists stock and Pix price of every product; returns null when the page is not a readable result.
export function parsePichauSearch(html: string, term: string): Offer[] | null {
  let text = '';
  for (const match of html.matchAll(/self\.__next_f\.push\((\[[\s\S]*?)\)<\/script>/g)) { try { const chunk: unknown = JSON.parse(match[1] ?? '[]'); if (Array.isArray(chunk) && typeof chunk[1] === 'string') text += chunk[1]; } catch { continue; } }
  const start = text.indexOf('{"products":{"items":['); if (start < 0) return null;
  const raw = balancedJson(text, start); if (!raw) return null;
  let items: unknown[];
  try { const parsed = z.object({ products: z.object({ items: z.array(z.unknown()) }) }).safeParse(JSON.parse(raw)); if (!parsed.success) return null; items = parsed.data.products.items; } catch { return null; }
  return sortedOffers(items.flatMap((item): Offer[] => {
    const parsed = pichauItem.safeParse(item); if (!parsed.success) return [];
    const p = parsed.data; if (p.stock_status !== 'IN_STOCK' || !matchesProduct(term, p.name)) return [];
    const pix = p.pichau_prices.avista_method.toUpperCase() === 'PIX';
    return [{ title: p.name, store: 'Pichau', price: pix ? p.pichau_prices.avista : p.pichau_prices.final_price, original_price: null, payment_condition: pix ? 'À vista no Pix' : 'Preço informado pela loja · confirme pagamento', url: `https://www.pichau.com.br/${p.url_key}`, image_url: p.image?.url ?? null }];
  })).slice(0, 4);
}
// TerabyteShop's own search marks stock on every card; only in-stock products become candidates, priced later on their page.
export function parseTerabyteSearch(html: string, term: string): { link: string; title: string }[] | null {
  if (!html.includes('data-tss-product')) return null;
  const found: { link: string; title: string }[] = [];
  for (const card of html.split('<div class="product-item" ').slice(1)) {
    const stock = /data-tss-estoque="(\d+)"/.exec(card.slice(0, 400)); const link = /class="product-item__name" href="(https:\/\/www\.terabyteshop\.com\.br\/produto\/\d+\/[^"]+)" title="([^"]+)"/.exec(card);
    if (!stock?.[1] || stock[1] === '0' || !link?.[1] || !link[2]) continue;
    const title = link[2].replace(/&(amp;)+/g, '&').replace(/&quot;/g, '"');
    if (matchesProduct(term, title)) found.push({ link: link[1], title });
  }
  return found.slice(0, 3);
}
// KaBuM!'s own search lists what it has available; each candidate is still priced on its product page.
export function parseKabumSearch(html: string, term: string): { link: string; title: string }[] | null {
  const nextData = /<script[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i.exec(html); if (!nextData?.[1]) return null;
  try {
    const page = z.object({ props: z.object({ pageProps: z.object({ data: z.unknown() }) }) }).parse(JSON.parse(nextData[1])); const raw = page.props.pageProps.data;
    const data = z.object({ catalogServer: z.object({ data: z.array(z.unknown()) }) }).safeParse(typeof raw === 'string' ? JSON.parse(raw) : raw); if (!data.success) return null;
    const item = z.object({ code: z.number().int().positive(), name: z.string(), friendlyName: z.string().regex(/^[a-z0-9-]+$/), available: z.boolean() });
    return data.data.catalogServer.data.flatMap(entry => { const parsed = item.safeParse(entry); return parsed.success && parsed.data.available && matchesProduct(term, parsed.data.name) ? [{ link: `https://www.kabum.com.br/produto/${parsed.data.code}/${parsed.data.friendlyName}`, title: parsed.data.name }] : []; }).slice(0, 3);
  } catch { return null; }
}
async function kabumCandidates(term: string): Promise<{ link: string; title: string }[]> {
  // KaBuM!'s search is free to read, so it also gets the natural variations of the name.
  const pages = await Promise.all(searchVariants(term).map(async variant => {
    try {
      const slug = searchWords(variant).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const response = await fetch(`https://www.kabum.com.br/busca/${slug}`, { signal: AbortSignal.timeout(9000), headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'text/html' } });
      if (!response.ok) { await response.body?.cancel(); return []; }
      return parseKabumSearch((await response.text()).slice(0, 1500000), term) ?? [];
    } catch { return []; }
  }));
  return [...new Map(pages.flat().map(item => [item.link, item])).values()].slice(0, 4);
}
async function storeSearch<T>(url: string, parse: (html: string) => T | null, store: string): Promise<T | null> {
  try { const html = await scrapeStorePage(url, 'storeSearch'); return html ? parse(html) : null; }
  catch (error) { console.error(`Busca interna ${store}:`, error instanceof Error ? error.message : error); return null; }
}
const pichauOffers = (term: string) => storeSearch(`https://www.pichau.com.br/search?q=${encodeURIComponent(searchWords(term))}`, html => parsePichauSearch(html, term), 'Pichau');
const terabyteCandidates = (term: string) => storeSearch(`https://www.terabyteshop.com.br/busca?str=${encodeURIComponent(searchWords(term)).replace(/%20/g, '+')}`, html => parseTerabyteSearch(html, term), 'TerabyteShop');
// Limits simultaneous store reads, so a search across every store never exhausts the server's connections.
type Gate = <T>(task: () => Promise<T>) => Promise<T>;
function createGate(size: number): Gate {
  let active = 0; const waiting: (() => void)[] = [];
  return async task => {
    if (active >= size) await new Promise<void>(resolve => waiting.push(resolve)); else active++;
    try { return await task(); } finally { const next = waiting.shift(); if (next) next(); else active--; }
  };
}
const ungated: Gate = task => task();
// Product pages the page reader may open per store and search: none where it is known to be walled or unnecessary.
const READER_PAGES: Record<string, number> = { Pichau: 2, TerabyteShop: 2, Gigantec: 2, Inpower: 2, Magalu: 2, 'KaBuM!': 0, 'Mercado Livre': 0, Shopee: 0, 'Amazon BR': 1, Patoloco: 1, FGTEC: 1, WAZ: 1, 'Guerra Digital': 1, 'GK InfoStore': 1, 'Livraria Leitura': 1, 'Livraria da Travessa': 1, 'Martins Fontes Paulista': 1, 'Livraria da Vila': 1, Panini: 1, HarperCollins: 1, 'Estante Virtual': 1, 'Companhia das Letras': 1, 'LG Brasil': 1, Fortrek: 1, 'Editora Aleph': 1, 'DarkSide Books': 1 };
const readerPages = (store: string) => READER_PAGES[store] ?? 1;
const CORE_STORES = new Set(['KaBuM!', 'Pichau', 'TerabyteShop', 'Mercado Livre', 'Shopee']);
// `direct` marks a link the user registered: the page is the product by definition, so its title is not matched against the name.
async function getOffer(link: string, title: string, term: string, allowScrape = false, gate: Gate = ungated, direct = false): Promise<{ offer: Offer | null; blocked: boolean }> {
  const resolved = await resolveUrl(link); const url = resolved ? cleanLink(resolved) : null; if (!url) return { offer: null, blocked: false }; const store = storeForUrl(url); if (!store) return { offer: null, blocked: false };
  let price: number | null = null; let image: string | null = null;
  let condition = 'Preço informado pela loja · confirme pagamento'; let original: number | null = null;
  let blocked = false;
  try {
    await gate(async () => {
      const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(6500), headers: storeForUrl(url) === 'Amazon BR' ? BROWSER_HEADERS : { 'User-Agent': 'Mozilla/5.0', Accept: 'text/html', 'Accept-Language': 'pt-BR,pt;q=0.9' } });
      if (response.ok) {
        const html = (await response.text()).slice(0, 2000000); const data = extractJsonOffer(html, term, url, direct);
        blocked = !data && /Login Necessário|verificação de segurança|captcha|access denied|Just a moment|Não é possível acessar/i.test(html);
        if (data) { price = data.price; image = data.image; title = data.name; condition = data.condition; original = data.original; }
      } else { blocked = true; await response.body?.cancel(); }
    });
  } catch { blocked = true; /* No unverified snippet is treated as a product price. */ }
  if (!price && allowScrape) {
    try {
      const html = await gate(() => scrapeStorePage(url)); const data = html ? extractJsonOffer(html, term, url, direct) : null;
      if (data) { price = data.price; image = data.image; title = data.name; condition = data.condition; original = data.original; blocked = false; }
    } catch (error) { console.error(`Leitura ${store}:`, error); blocked = true; }
  }
  if (!price) return { offer: null, blocked };
  return { offer: { title, url, store, price, original_price: original, payment_condition: condition, image_url: image }, blocked: false };
}
const BROWSER_HEADERS = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8', 'Accept-Language': 'pt-BR,pt;q=0.9' };
// A registered link is recognised by store page, whatever tracking parameters it carries.
function linkKey(link: string): string { try { const u = new URL(canonicalOfferUrl(link)); return `${u.hostname.replace(/^www\./, '')}${u.pathname.replace(/\/$/, '')}`; } catch { return link; } }
function cleanLink(link: string): string { try { const u = new URL(canonicalOfferUrl(link)); u.searchParams.delete('srsltid'); u.hash = ''; return u.href; } catch { return link; } }
export async function collectOffers(term: string, directUrls: string[] = [], aliexpressFloor = 0, category: string | null = null) {
  // Every product is looked up in every national store of the list, whatever its category; AliExpress only in the categories that allow it.
  const aliexpress = aliexpressAllowed(category) ? aliexpressOffers(term, aliexpressFloor, directUrls) : null;
  // With affiliate API credentials, Shopee prices come from its API instead of its login-walled pages.
  const shopeeApi = shopeeConfigured(); const shopee = shopeeApi ? shopeeOffers(term, aliexpressFloor) : null;
  // Each store's own search knows its stock, which a web search does not.
  const pichau = pichauOffers(term); const terabyte = terabyteCandidates(term); const kabum = kabumCandidates(term);
  // A few plain searches by name; a failed one never stops the others, the registered links or the stores' own searches.
  const web = await Promise.all(webSearches(term).map(async query => {
    try { return { organic: (await serperSearch(query)).organic ?? [], failed: false, code: '' }; }
    catch (error) { console.error('Busca na web:', error); return { organic: [], failed: true, code: /\((\d{3})\)/.exec(error instanceof Error ? error.message : '')?.[1] ?? '' }; }
  }));
  const organic = web.flatMap(search => search.organic);
  const searches = STORES.filter(store => store !== 'AliExpress' && !(shopeeApi && store === 'Shopee')).map(store => ({ store: store as string, results: { organic: organic.filter(r => storeForUrl(r.link) === store) } }));
  const offers: Offer[] = [];
  const statuses: string[] = [];
  const found: Listing[] = [];
  const gate = createGate(5);
  const directLinks = new Set(directUrls.map(linkKey)); const isDirect = (link: string) => directLinks.has(linkKey(link));
  // Stores are read side by side; results are merged in the store order, so the outcome never depends on timing.
  const stores = await Promise.all(searches.map(async search => {
    const own = search.store === 'Pichau' ? await pichau : null; const inStock = search.store === 'TerabyteShop' ? await terabyte ?? [] : search.store === 'KaBuM!' ? await kabum : [];
    const candidates = [...directUrls.filter(link => storeForUrl(link) === search.store).map(link => ({ link, title: term })), ...inStock, ...(own ? [] : search.results.organic ?? []).filter(r => matchesProduct(term, r.title))];
    const unique = [...new Map(candidates.map(r => { try { const u = new URL(canonicalOfferUrl(r.link)); u.searchParams.delete('srsltid'); u.hash = ''; return [u.href, { ...r, link: u.href }] as const; } catch { return [r.link, r] as const; } })).values()].slice(0, CORE_STORES.has(search.store) ? 4 : 3);
    // Every product link of the store is kept as a listing, priced or not, for equivalence checks.
    const listed: Listing[] = [];
    for (const r of [...unique, ...(search.results.organic ?? [])].slice(0, 12)) if (isProductUrl(r.link) && storeForUrl(r.link) === search.store) listed.push({ title: r.title, store: search.store, url: cleanLink(r.link), price: null, payment_condition: null });
    const results = await Promise.all(unique.map((r, index) => getOffer(r.link, r.title, term, index < readerPages(search.store), gate, isDirect(r.link))));
    let priced = [...(own ?? []), ...results.flatMap(result => result.offer && result.offer.store === search.store ? [result.offer] : [])];
    // A registered Amazon link wins over anything the search found: other variations never overwrite the linked offer.
    if (search.store === 'Amazon BR' && priced.some(o => isDirect(o.url))) priced = priced.filter(o => isDirect(o.url));
    // On Magalu, partner sellers count only for books, which Magalu rarely sells itself.
    if (search.store === 'Magalu' && category !== 'Livros') priced = priced.filter(o => o.payment_condition.startsWith(MAGALU_OWN));
    // On Amazon, what Amazon itself sells and delivers comes before partner sellers.
    if (search.store === 'Amazon BR' && priced.some(o => o.payment_condition.startsWith(AMAZON_OWN))) priced = priced.filter(o => o.payment_condition.startsWith(AMAZON_OWN));
    const blocked = results.some(result => result.blocked);
    // Stores the search did not reach are counted together instead of listed one by one.
    return { listed, priced, status: priced.length ? `${search.store}: ${priced.length} oferta(s) confirmada(s)` : unique.length ? `${search.store}: ${blocked ? 'acesso ou preço não confirmado' : 'sem oferta confirmada'}` : null };
  }));
  for (const store of stores) { found.push(...store.listed); offers.push(...store.priced); if (store.status) statuses.push(store.status); }
  if (shopee) { const result = await shopee; offers.push(...result.offers); statuses.push(result.status); }
  if (aliexpress) { const ali = await aliexpress; offers.push(...ali.offers); statuses.push(ali.status); }
  const silent = stores.filter(store => !store.status).length; if (silent) statuses.push(`${silent} loja(s) sem resultado nesta busca`);
  // A web search that fails is reported, never thrown: prices from links and store searches are still saved.
  if (web.some(search => search.failed)) statuses.push(web.every(search => search.failed) ? `Busca na web indisponível nesta atualização (${web.find(search => search.code)?.code ? `erro ${web.find(search => search.code)?.code} do Serper` : 'sem resposta do Serper'}; confira a conexão e o saldo)` : 'Busca na web parcial nesta atualização');
  const sorted = sortedOffers([...new Map(offers.map(o => [o.url, o])).values()]);
  const priced = new Set(sorted.map(o => o.url));
  const listings: Listing[] = [...sorted.map(o => ({ title: o.title, store: o.store, url: o.url, price: o.price, payment_condition: o.payment_condition })), ...[...new Map(found.map(l => [l.url, l])).values()].filter(l => !priced.has(l.url) && !l.title.startsWith('https://'))];
  return { offers: sorted, listings, summary: statuses.join(' · ') };
}
async function recheckOffers(offers: Offer[], term: string, floor: number, directUrls: string[]): Promise<Offer[]> {
  const directLinks = new Set(directUrls.map(linkKey));
  const second: Offer[] = []; const shopeeApi = shopeeConfigured(); const listed = offers.some(o => o.store === 'Pichau') ? await pichauOffers(term) ?? [] : []; const again = new Set(listed.map(o => o.url));
  const pages = offers.filter(o => o.store !== 'AliExpress' && !(shopeeApi && o.store === 'Shopee') && !again.has(o.url));
  for (let i = 0; i < pages.length; i += 3) {
    const batch = await Promise.all(pages.slice(i, i + 3).map(o => getOffer(o.url, o.title, term, readerPages(o.store) > 0, ungated, directLinks.has(linkKey(o.url)))));
    for (const result of batch) if (result.offer) second.push(result.offer);
  }
  if (listed.length) second.push(...listed);
  if (shopeeApi && offers.some(o => o.store === 'Shopee')) second.push(...(await shopeeOffers(term, floor)).offers);
  if (offers.some(o => o.store === 'AliExpress')) second.push(...(await aliexpressOffers(term, floor, directUrls)).offers);
  return second;
}
export async function findOffers(term: string, directUrls: string[] = []): Promise<Offer[]> { return (await collectOffers(term, directUrls)).offers; }
export async function syncProduct(client: SupabaseClient<Database>, product: Product) {
  // AliExpress listings far below the user's goal are variations or accessories, not the product.
  const floor = product.target_price * 0.5;
  const collected = await collectOffers(product.name, product.direct_urls, floor, product.category);
  // Nothing is saved before the title passes the negative keywords and the price passes the 35%-of-goal floor.
  const valid = collected.offers.filter(o => isValidProductTitle(o.title, product.category, product.name) && passesPriceFloor(o.price, product.target_price));
  const dropped = collected.offers.length - valid.length;
  const first = { offers: valid, summary: dropped ? `${collected.summary} · Filtro de validação: ${dropped} anúncio(s) descartado(s) por título ou preço abaixo de 35% da meta` : collected.summary };
  const offers = first.offers.length ? confirmTwice(first.offers, await recheckOffers(first.offers, product.name, floor, product.direct_urls)) : [];
  const summary = first.offers.length ? `${first.summary} · Dupla verificação: ${offers.length} de ${first.offers.length} preço(s) confirmado(s)` : first.summary;
  const checkedAt = new Date().toISOString(); const best = offers[0];
  if (!best) {
    const { error } = await client.from('monitored_products').update({ last_checked_at: checkedAt, sync_message: `${summary}. Nenhum preço confirmado nesta busca; valores anteriores, se houver, não foram revalidados.` }).eq('id', product.id);
    if (error) throw error; return { found: false, offers: 0 };
  }
  const { error: clearError } = await client.from('product_offers').delete().eq('product_id', product.id); if (clearError) throw clearError;
  const { error: offersError } = await client.from('product_offers').insert(offers.map(o => ({ ...o, product_id: product.id, checked_at: checkedAt }))); if (offersError) throw offersError;
  // One point per store (its cheapest offer) keeps a timeline for every store; the best price is derived with `bestHistory`.
  const perStore = [...new Map([...offers].reverse().map(o => [o.store, o])).values()];
  const { error: historyError } = await client.from('price_history').insert(perStore.map(o => ({ product_id: product.id, price: o.price, original_price: o.original_price, payment_condition: o.payment_condition, store: o.store, recorded_at: checkedAt }))); if (historyError) throw historyError;
  const { error } = await client.from('monitored_products').update({ current_price: best.price, original_price: best.original_price, payment_condition: best.payment_condition, best_store: best.store, product_url: best.url, image_url: best.image_url, last_checked_at: checkedAt, sync_message: summary }).eq('id', product.id); if (error) throw error;
  await notifyPriceAlert(client, { ...product, current_price: best.price, original_price: best.original_price, payment_condition: best.payment_condition, best_store: best.store, product_url: best.url });
  return { found: true, offers: offers.length };
}
