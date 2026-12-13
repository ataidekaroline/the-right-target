import { z } from 'zod';
import { matchesProduct, sortedOffers, type Offer } from './monitor';

// Shopee's affiliate Open API: the only source of Shopee prices, since its pages require login.
const ENDPOINT = 'https://open-api.affiliate.shopee.com.br/graphql';
const CONDITION = 'Preço anunciado na Shopee · confirme variação e frete';
export function shopeeConfigured(): boolean { return !!process.env['SHOPEE_APP_ID'] && !!process.env['SHOPEE_APP_SECRET']; }
export async function shopeeAuthorization(appId: string, secret: string, timestamp: number, payload: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${appId}${timestamp}${payload}${secret}`));
  const signature = [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
  return `SHA256 Credential=${appId}, Timestamp=${timestamp}, Signature=${signature}`;
}
const amount = z.union([z.string(), z.number()]).transform(v => Number(v)).pipe(z.number().positive());
const node = z.object({ itemId: z.union([z.string(), z.number()]).transform(String).pipe(z.string().regex(/^\d+$/)), shopId: z.union([z.string(), z.number()]).transform(String).pipe(z.string().regex(/^\d+$/)), productName: z.string().min(3), priceMin: amount, priceMax: amount.nullish(), imageUrl: z.string().nullish() });
const page = z.object({ data: z.object({ productOfferV2: z.object({ nodes: z.array(z.unknown()) }) }) });
// Returns null when the answer is not a product list; listings show their cheapest variation, so far-below-typical prices are dropped.
export function parseShopeeOffers(body: unknown, term: string, floor = 0): Offer[] | null {
  const parsed = page.safeParse(body); if (!parsed.success) return null;
  const offers = parsed.data.data.productOfferV2.nodes.flatMap((raw): Offer[] => {
    const item = node.safeParse(raw); if (!item.success || !matchesProduct(term, item.data.productName)) return [];
    const i = item.data;
    return [{ title: i.productName, store: 'Shopee', price: i.priceMin, original_price: null, payment_condition: CONDITION, url: `https://shopee.com.br/product/${i.shopId}/${i.itemId}`, image_url: i.imageUrl ?? null }];
  });
  const prices = offers.map(o => o.price).sort((a, b) => a - b); const median = prices[Math.floor(prices.length / 2)] ?? 0;
  return sortedOffers(offers.filter(o => o.price >= Math.max(floor, median * 0.6))).slice(0, 3);
}
export async function shopeeOffers(term: string, floor: number): Promise<{ offers: Offer[]; status: string }> {
  const appId = process.env['SHOPEE_APP_ID']; const secret = process.env['SHOPEE_APP_SECRET']; let offers: Offer[] | null = null;
  if (appId && secret) {
    try {
      const keyword = term.replace(/\([^)]*\bou\b[^)]*\)/gi, '').replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100);
      const payload = JSON.stringify({ query: 'query($keyword: String) { productOfferV2(keyword: $keyword, page: 1, limit: 30) { nodes { itemId shopId productName priceMin priceMax imageUrl } } }', variables: { keyword } });
      const response = await fetch(ENDPOINT, { method: 'POST', headers: { Authorization: await shopeeAuthorization(appId.trim(), secret.trim(), Math.floor(Date.now() / 1000), payload), 'Content-Type': 'application/json' }, body: payload, signal: AbortSignal.timeout(15000) });
      const body: unknown = await response.json().catch(() => null);
      offers = response.ok ? parseShopeeOffers(body, term, floor) : null;
      if (!offers) console.error(`Shopee API [${response.status}]:`, JSON.stringify(z.object({ errors: z.array(z.object({ message: z.string() })) }).safeParse(body).data?.errors ?? 'resposta inesperada').slice(0, 400));
    } catch (error) { console.error('Shopee API:', error instanceof Error ? error.message : 'falha de rede'); }
  }
  return { offers: offers ?? [], status: `Shopee: ${offers?.length ? `${offers.length} oferta(s) confirmada(s)` : offers ? 'sem oferta confirmada' : 'acesso ou preço não confirmado'}` };
}
