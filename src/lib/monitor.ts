import type { Database } from '@/integrations/supabase/types';
export type Product = Database['public']['Tables']['monitored_products']['Row'] & { offer_stores?: string[] };
export type History = Database['public']['Tables']['price_history']['Row'];
export type SavedOffer = Database['public']['Tables']['product_offers']['Row'];
export type Offer = { title: string; store: string; price: number; original_price: number | null; payment_condition: string; url: string; image_url: string | null };
export const STORES = ['KaBuM!', 'Pichau', 'TerabyteShop', 'Amazon BR', 'AliExpress', 'Gigantec', 'Patoloco', 'GK InfoStore', 'WAZ', 'Guerra Digital', 'Inpower', 'FGTEC', 'Magalu', 'Mercado Livre', 'Shopee', 'Livraria Leitura', 'Livraria da Travessa', 'Martins Fontes Paulista', 'Livraria da Vila', 'Panini', 'HarperCollins', 'Estante Virtual', 'Companhia das Letras', 'LG Brasil', 'Fortrek', 'Editora Aleph', 'DarkSide Books', 'Samsung', 'Motorola', 'Lenovo', 'Realme', 'ASUS', 'Fast Shop', 'Casas Bahia', 'Ponto Frio', 'Avell', 'Acer', 'Dell', 'Alligator Shop', 'Kalunga', 'Made in Brazil', 'Harmonia Musical', 'Mundomax', 'Multisom', 'Serenata', 'Krunner', 'Ninja Som', 'Comix', 'Mundos Infinitos', 'Pipoca & Nanquim', 'NewPOP', 'Livrarias Curitiba'] as const;
// AliExpress is searched only where import taxes are worth it: peripherals, memory and SSDs. Everything else is tracked in the national stores only.
const ALIEXPRESS_CATEGORIES: readonly string[] = ['Controles & Periféricos', 'Armazenamento & RAM'];
export function aliexpressAllowed(category: string | null): boolean { return category !== null && ALIEXPRESS_CATEGORIES.includes(category); }
export const CATEGORIES = ['Placas de Vídeo', 'Monitores', 'Armazenamento & RAM', 'Controles & Periféricos', 'Console', 'Outros Eletrônicos', 'Smartphones', 'Tablets', 'Instrumentos Musicais', 'Notebooks', 'Notebook Gamer', 'Livros', 'Outros'] as const;
// An Amazon product is its ASIN: tracking parameters and title slugs are dropped, so the page read is always the linked one.
export function amazonAsin(value: string): string | null { try { return storeForUrl(value) === 'Amazon BR' ? /\/(?:dp|gp\/product)\/([A-Z0-9]{10})(?:\/|$)/.exec(new URL(value).pathname)?.[1] ?? null : null; } catch { return null; } }
export function canonicalOfferUrl(value: string): string { const asin = amazonAsin(value); return asin ? `https://www.amazon.com.br/dp/${asin}` : value; }
const STORE_DOMAINS: Record<string, string> = { 'kabum.com.br': 'KaBuM!', 'pichau.com.br': 'Pichau', 'terabyteshop.com.br': 'TerabyteShop', 'mercadolivre.com.br': 'Mercado Livre', 'mercadolibre.com': 'Mercado Livre', 'shopee.com.br': 'Shopee', 'aliexpress.com': 'AliExpress', 'amazon.com.br': 'Amazon BR', 'gigantec.com.br': 'Gigantec', 'patoloco.com.br': 'Patoloco', 'gkinfostore.com.br': 'GK InfoStore', 'waz.com.br': 'WAZ', 'guerradigital.com.br': 'Guerra Digital', 'inpower.com.br': 'Inpower', 'fgtec.com.br': 'FGTEC', 'magazineluiza.com.br': 'Magalu', 'leitura.com.br': 'Livraria Leitura', 'travessa.com.br': 'Livraria da Travessa', 'martinsfontespaulista.com.br': 'Martins Fontes Paulista', 'livrariadavila.com.br': 'Livraria da Vila', 'panini.com.br': 'Panini', 'harpercollins.com.br': 'HarperCollins', 'estantevirtual.com.br': 'Estante Virtual', 'companhiadasletras.com.br': 'Companhia das Letras', 'lg.com': 'LG Brasil', 'fortrek.com.br': 'Fortrek', 'aleph.com.br': 'Editora Aleph', 'editoraaleph.com.br': 'Editora Aleph', 'darksidebooks.com.br': 'DarkSide Books', 'shop.samsung.com': 'Samsung', 'motorola.com.br': 'Motorola', 'lenovo.com': 'Lenovo', 'realmestore.com.br': 'Realme', 'asus.com': 'ASUS', 'fastshop.com.br': 'Fast Shop', 'casasbahia.com.br': 'Casas Bahia', 'pontofrio.com.br': 'Ponto Frio', 'avell.com.br': 'Avell', 'br-store.acer.com': 'Acer', 'dell.com': 'Dell', 'alligatorshop.com.br': 'Alligator Shop', 'kalunga.com.br': 'Kalunga', 'madeinbrazil.com.br': 'Made in Brazil', 'harmoniamusical.com.br': 'Harmonia Musical', 'mundomax.com.br': 'Mundomax', 'multisom.com.br': 'Multisom', 'serenata.com.br': 'Serenata', 'krunner.com.br': 'Krunner', 'ninjasom.com.br': 'Ninja Som', 'comix.com.br': 'Comix', 'mundosinfinitos.com.br': 'Mundos Infinitos', 'pipocaenanquim.com.br': 'Pipoca & Nanquim', 'lojanewpop.com.br': 'NewPOP', 'livrariascuritiba.com.br': 'Livrarias Curitiba' };
// Worldwide brand sites count only on their Brazilian store pages.
const BRAZIL_PATHS: Record<string, RegExp> = { Samsung: /^\/br\//i, Lenovo: /^\/br\//i, ASUS: /^\/br\//i, Dell: /^\/pt-br\//i };
// One store list serves every category. The web is searched by the product's name alone, in a few plain queries; results are then filtered against the store list in code.
export function webSearches(term: string): string[] {
  // Brand and main model only: alternatives in parentheses, commas and the tail of secondary specs are left out; the exact model is still checked in each result's title.
  const clean = term.replace(/\([^)]*\bou\b[^)]*\)/gi, ' ').replace(/[(),;"”']/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 8).join(' ');
  // One search per product per update: each Serper request is a paid credit.
  return [clean];
}
// The scheduled sweep skips a product checked less than six hours ago; adding a product and the manual refresh never go through this.
export const SYNC_CACHE_HOURS = 6;
export function needsSync(lastCheckedAt: string | null, now: number): boolean { return lastCheckedAt === null || now - new Date(lastCheckedAt).getTime() >= SYNC_CACHE_HOURS * 3600000; }
export function storeForUrl(value: string): string | null {
  try { const u = new URL(value); if (u.protocol !== 'https:' || u.username || u.password || u.port) return null; return Object.entries(STORE_DOMAINS).find(([domain]) => u.hostname === domain || u.hostname.endsWith('.' + domain))?.[1] ?? null; } catch { return null; }
}
export function isProductUrl(value: string): boolean {
  if (!storeForUrl(value)) return false;
  const u = new URL(value);
  if (storeForUrl(value) === 'KaBuM!') return /^\/produto\/\d+\//i.test(u.pathname);
  if (storeForUrl(value) === 'TerabyteShop') return /^\/produto\/\d+\//i.test(u.pathname);
  if (storeForUrl(value) === 'Mercado Livre') return /\/p\/MLB\d+|MLB-?\d+/i.test(u.pathname) && !u.hostname.startsWith('lista.');
  if (storeForUrl(value) === 'AliExpress') return /^\/item\/\d+\.html$/i.test(u.pathname);
  if (storeForUrl(value) === 'Shopee') return /-i\.\d+\.\d+|\/product\/\d+\/\d+/i.test(u.pathname);
  if (storeForUrl(value) === 'Amazon BR') return /\/(dp|gp\/product)\/[A-Z0-9]{10}(\/|$)/.test(u.pathname);
  if (storeForUrl(value) === 'Magalu') return /\/p\/[a-z0-9]{6,}(\/|$)/i.test(u.pathname);
  if (storeForUrl(value) === 'Guerra Digital') return /^\/produtos\/[a-z0-9-]{10,}\/?$/i.test(u.pathname);
  if (storeForUrl(value) === 'WAZ') return /^\/[a-z0-9-]{10,}\/p$/i.test(u.pathname);
  if (storeForUrl(value) === 'Gigantec' || storeForUrl(value) === 'GK InfoStore') return /^\/[a-z0-9-]{10,}\.html$/i.test(u.pathname);
  // LG's official store is its Brazilian site only, on a page that ends in a model code.
  if (storeForUrl(value) === 'LG Brasil') return /^\/br\/(?:[a-z0-9-]+\/)+[a-z0-9-]*\d[a-z0-9-]*\/?$/i.test(u.pathname);
  const brazil = BRAZIL_PATHS[storeForUrl(value) ?? '']; if (brazil && !brazil.test(u.pathname)) return false;
  if (['Patoloco', 'Inpower', 'FGTEC'].includes(storeForUrl(value) ?? '')) return /^\/[a-z0-9-]{20,}\/?$/i.test(u.pathname);
  return u.pathname.length > 10 && !/^\/(busca|search|catalogo|categoria|categories|ofertas|hardware|perifericos|monitores|collections|autor|autores|blog)(\/|$)/i.test(u.pathname);
}
const PC3_NAMES: Record<string, string> = { '1066': '8500', '1333': '10600', '1600': '12800', '1866': '14900' };
// Natural variations of a search: the plain name, then one per capacity listed as an alternative.
export function searchVariants(term: string): string[] {
  const clean = term.replace(/\([^)]*\bou\b[^)]*\)/gi, ' ').replace(/[()"”]/g, ' ').replace(/\s+/g, ' ').trim();
  const sizes = [...term.matchAll(/\(([^)]*\bou\b[^)]*)\)/gi)].flatMap(group => [...(group[1] ?? '').matchAll(/\b\d+\s?(?:gb|tb)\b/gi)].map(size => size[0].replace(/\s/g, '').toUpperCase()));
  return [clean, ...[...new Set(sizes)].map(size => `${clean} ${size}`)].slice(0, 3);
}
// A price alert goes out once per drop: at or below the goal, and only again when the price falls further.
export function shouldAlert(product: Pick<Product, 'current_price' | 'target_price' | 'last_alert_price'>): boolean {
  const price = product.current_price; if (price === null || price <= 0 || price > product.target_price) return false;
  return product.last_alert_price === null || price < product.last_alert_price;
}
export function alertPayload(product: Pick<Product, 'name' | 'current_price' | 'target_price' | 'original_price' | 'best_store' | 'payment_condition' | 'product_url' | 'is_urgent'>) {
  return { name: product.name, current_price: product.current_price, target_price: product.target_price, original_price: product.original_price, best_store: product.best_store, payment_condition: product.payment_condition, product_url: product.product_url, is_urgent: product.is_urgent };
}
export function matchesProduct(term: string, title: string): boolean {
  const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  // Parentheses listing alternatives ("825GB ou 1TB") describe options, not words every listing must carry.
  const core = term.replace(/\([^)]*\bou\b[^)]*\)/gi, ' ');
  const requested = normalize(core); const candidate = normalize(title).replace(/\bps(\d)\b/g, 'playstation $1');
  // A console search accepts consoles of that generation only, never its games, controllers, docks or the Pro model.
  if (/\b(playstation|xbox)\b/.test(requested) && !/\b(controle|headset|jogo|base|pro)\b/.test(requested) && (!/\bconsoles?\b/.test(candidate) || /\bpro\b/.test(candidate))) return false;
  // "Ultimate 2" is neither "Ultimate 2C" nor "Ultimate 2.4": the number must follow its name and stand alone; "Vol. 2" still counts.
  for (const generation of core.matchAll(/(?:([A-Za-zÀ-ÿ]{3,})\s+)?(?<![\d.,])\b(\d{1,2})\b(?![.,]\d|\s*["”])/g)) {
    const before = generation[1] ? `\\b${normalize(generation[1])}\\s+` : '\\b';
    if (!new RegExp(`${before}(?:(?:vol|volume|livro|tomo|parte) )?${generation[2]}\\b(?!\\s?[b-df-np-z]\\b)(?!\\s\\d)`).test(candidate)) return false;
  }
  // "Capa dura" and "capa comum" are book bindings, not a cover sold as an accessory.
  if (/\b(cabo|suporte|capa|pelicula|adaptador|reparo|conserto|jogo|bolsa|skin|adesivo|substituicao|faceplate|botao|case|estojo|carregamento|carregador|dock|grip|protetor|caixa vazia)\b/.test(candidate.replace(/\bcapa (dura|comum|mole|flexivel|cartonada|brochura)\b/g, ' ')) && !/\b(cabo|suporte|capa|pelicula|adaptador|jogo|bolsa|skin|adesivo|botao|case|estojo|carregador|dock|grip)\b/.test(requested)) return false;
  const gpu = /rtx\s*(\d{4})/.exec(requested);
  if (gpu?.[1]) return new RegExp(`rtx\\s*(?:(?:dual|prime)\\s+)?${gpu[1]}\\b`).test(candidate) && !/\b(pc|computador|notebook)\b/.test(candidate) && !new RegExp(`rtx\\s*(?:(?:dual|prime)\\s+)?${gpu[1]}\\s*ti\\b`).test(candidate);
  const screen = /\b(\d{2})\s*(?:quad|qhd|ultrawide|curvo|polegadas)|\b(\d{2})\s*["”]/i.exec(term);
  if (screen && !candidate.includes(screen[1] ?? screen[2] ?? '')) return false;
  // A memory kit is never an upgrade kit, a PC or a board that merely uses that memory.
  if (/\bmemoria\b/.test(requested) && (!/\b(memoria|memory|ram)\b/.test(candidate) || /\b(intel|ryzen|core|processador|upgrade|notebook|laptop|servidor|servidores|workstation|precision|ecc|registrada|sodimm|so dimm|proc|mae|cooler)\b|\b\d{4,5}r\b|\b\d+\s?(pcs|pecas|unidades)\b/.test(candidate))) return false;
  if (/\bmemoria\b/.test(requested)) {
    // A heatsink sold for memory is not memory; modules that come "com dissipador" are.
    if (/\b(dissipador(es)?|heatsinks?)\b/.test(candidate) && !/\b\d+\s?gb\b/.test(candidate)) return false;
    if (/\bdissipador(es)?( de calor)? (para|p|de) memoria/.test(candidate)) return false;
    // The frequency is exact: "1333MHz", "1333 MHz" or its PC3 name.
    const mhz = /\b(\d{3,4})\s?mhz\b/.exec(requested)?.[1];
    if (mhz) { const pc = PC3_NAMES[mhz]; if (!new RegExp(`\\b${mhz}\\s?(mhz)?\\b${pc ? `|\\bpc3l? ${pc}` : ''}`).test(candidate)) return false; }
    // Capacities listed as alternatives: a single module or a kit of one of them.
    const sizes = [...term.matchAll(/\(([^)]*\bou\b[^)]*)\)/gi)].flatMap(group => [...(group[1] ?? '').matchAll(/(\d+)\s?gb/gi)].map(size => size[1] ?? ''));
    if (sizes.length && !sizes.some(size => new RegExp(`(?<!\\d)${size}\\s?gb\\b`).test(candidate))) return false;
  }
  if (requested.includes('dual channel') && !/\b(kit|2x4|2x8|dual channel)\b/.test(candidate)) return false;
  if (/ssd/.test(requested) && !/\b(1tb|1 tb|960gb|960 gb)\b/.test(candidate)) return false;
  // "(Kingston, MSI ou XPG)" lists the accepted brands: one of them must be in the listing.
  const brands = [...term.matchAll(/\(([^)]*,[^)]*\bou\b[^)]*)\)/gi)].flatMap(m => normalize(m[1] ?? '').split(' ')).filter(t => t.length >= 3 && /^[a-z]+$/.test(t));
  if (brands.length && !brands.some(brand => candidate.includes(brand))) return false;
  const generic = ['gamer','sem','fio','com','para','preco','monitor','controle','memoria','placa','video','nvidia','geforce','curvo','ultrawide','quadhd','qhd','wqhd','freesync','premium','maxxaudio','kit','ram','dual','channel','headset','console','ssd','sony'];
  // Every distinctive word of the name (brand, line, model code) must be in the listing; specs and generic words are not.
  const tokens = requested.split(' ').filter(t => (t.length >= 3 || /[a-z]\d|\d[a-z]/.test(t)) && !generic.includes(t) && !/^\d+(gb|tb|hz|mhz|ms|k|p)?$/.test(t));
  return tokens.every(token => candidate.includes(token));
}
export function parseBRL(value: string): number | null {
  const match = /R\$\s*([\d.]+(?:,\d{1,2})?)/i.exec(value.replace(/\u00a0/g, ' '));
  if (!match?.[1]) return null; const n = Number(match[1].replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null;
}
export function discountPrice(original: number, percentage: number): number { return Math.round(original * (1 - percentage / 100) * 100) / 100; }
export function money(value: number | null): string { return value === null ? '—' : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value); }
export function percentageChange(price: number, baseline: number): number { return baseline > 0 ? ((price - baseline) / baseline) * 100 : 0; }
export function orderProducts(products: Product[]): Product[] { return [...products].sort((a,b) => Number(b.is_urgent) - Number(a.is_urgent) || a.priority_order - b.priority_order || a.created_at.localeCompare(b.created_at)); }
export function sortedOffers(offers: Offer[]): Offer[] { return offers.filter(o => isProductUrl(o.url) && storeForUrl(o.url) === o.store && o.price > 0).sort((a,b) => a.price - b.price); }
// The discreet tag on a card names where the price was captured.
export function storeTag(store: string, condition: string | null = null): string {
  if (store !== 'AliExpress') return store;
  return condition?.startsWith('Marcas+') ? 'AliExpress Marcas+' : condition?.startsWith('Choice') ? 'AliExpress Choice' : condition?.startsWith('Loja Oficial') ? 'AliExpress Loja Oficial' : 'AliExpress 4.6★+';
}
export function hasStoreOffer(product: Product, store: string): boolean { return product.best_store === store || !!product.offer_stores?.includes(store); }

// AliExpress is read from its own search page, which carries the Marcas+ badge of each listing.
export function aliexpressSearchUrl(term: string): string {
  const slug = term.replace(/\([^)]*\bou\b[^)]*\)/gi, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `https://pt.aliexpress.com/w/wholesale-${slug}.html`;
}
// A price is accepted only when two separate readings of the same offer agree.
export function confirmTwice(first: Offer[], second: Offer[]): Offer[] {
  const again = new Map(second.map(o => [o.url, o]));
  return first.filter(o => { const s = again.get(o.url); return !!s && s.price === o.price && s.original_price === o.original_price; });
}
export type PriceStatus = { tone: 'same' | 'up' | 'down' | 'first' | 'kept'; text: string };
export function priceStatus(history: Pick<History, 'price' | 'recorded_at'>[], lastCheckedAt: string | null): PriceStatus | null {
  const last = history.at(-1); if (!last) return null;
  if (lastCheckedAt && new Date(lastCheckedAt).getTime() > new Date(last.recorded_at).getTime()) return { tone: 'kept', text: 'Preço mantido · a última busca não confirmou um novo valor' };
  const previous = history.at(-2); if (!previous) return { tone: 'first', text: 'Primeiro preço registrado' };
  const diff = Math.round((last.price - previous.price) * 100) / 100;
  if (diff === 0) return { tone: 'same', text: 'Sem alteração de preço' };
  return diff > 0 ? { tone: 'up', text: `Preço subiu ${money(diff)} desde a última verificação` } : { tone: 'down', text: `Preço caiu ${money(-diff)} desde a última verificação` };
}
export type ArtKind = 'console' | 'gamepad' | 'headset' | 'monitor' | 'ssd' | 'ram' | 'gpu' | 'generic';
export function productArtKind(name: string, category: string): ArtKind {
  const n = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/playstation|\bps5\b|xbox|console|nintendo/.test(n)) return 'console';
  if (/headset|fone|headphone/.test(n)) return 'headset';
  if (/controle|gamepad|joystick|controlador/.test(n)) return 'gamepad';
  if (/monitor/.test(n)) return 'monitor';
  if (/\bssd\b|nvme|\bhd\b/.test(n)) return 'ssd';
  if (/memoria|\bram\b|ddr\d/.test(n)) return 'ram';
  if (/rtx|gtx|radeon|placa de video/.test(n)) return 'gpu';
  return category === 'Placas de Vídeo' ? 'gpu' : category === 'Monitores' ? 'monitor' : category === 'Armazenamento & RAM' ? 'ssd' : category === 'Controles & Periféricos' ? 'gamepad' : category === 'Console' ? 'console' : 'generic';
}

// A listing found in an approved store; price stays null until the store page confirms it.
export type Listing = { title: string; store: string; url: string; price: number | null; payment_condition: string | null };
export type Verdict = 'equivalente' | 'variante' | 'diferente';
export type Match = Listing & { verdict: Exclude<Verdict, 'diferente'>; reason: string };
// The model only labels listings by position: links, stores and prices always come from the search itself.
export function applyVerdicts(listings: Listing[], verdicts: { id: number; verdict: Verdict; reason: string }[]): Match[] {
  const seen = new Set<number>(); const matches: Match[] = [];
  for (const v of verdicts) {
    const listing = listings[v.id];
    if (!Number.isInteger(v.id) || !listing || seen.has(v.id)) continue;
    seen.add(v.id);
    if (v.verdict !== 'diferente') matches.push({ ...listing, verdict: v.verdict, reason: v.reason.replace(/\s+/g, ' ').trim().slice(0, 200) });
  }
  return matches.sort((a, b) => Number(b.verdict === 'equivalente') - Number(a.verdict === 'equivalente') || (a.price ?? Infinity) - (b.price ?? Infinity));
}

// History holds one point per store and check; the best price of each check is its cheapest point.
export function bestHistory<T extends Pick<History, 'price' | 'recorded_at'>>(history: T[]): T[] {
  const best = new Map<string, T>();
  for (const point of history) { const current = best.get(point.recorded_at); if (!current || point.price < current.price) best.set(point.recorded_at, point); }
  return [...best.values()].sort((a, b) => a.recorded_at.localeCompare(b.recorded_at));
}
export function cheapestPerStore<T extends { store: string; price: number }>(offers: T[]): T[] {
  const stores = new Map<string, T>();
  for (const offer of offers) { const current = stores.get(offer.store); if (!current || offer.price < current.price) stores.set(offer.store, offer); }
  return [...stores.values()].sort((a, b) => a.price - b.price);
}

// The card compares one offer per store, and up to four sellers of each marketplace, cheapest first with no store preferred.
const MARKETPLACES: readonly string[] = ['Mercado Livre', 'Shopee', 'AliExpress'];
export function comparisonOffers<T extends { store: string; price: number }>(offers: T[]): T[] {
  const kept = new Map<string, number>();
  return [...offers].sort((a, b) => a.price - b.price).filter(offer => { const count = kept.get(offer.store) ?? 0; if (count >= (MARKETPLACES.includes(offer.store) ? 4 : 1)) return false; kept.set(offer.store, count + 1); return true; });
}

// A captured price far below the goal is an accessory or a wrong variation, never a real offer of the product.
export const PRICE_FLOOR = 0.35;
export function passesPriceFloor(price: number, target: number): boolean { return price >= target * PRICE_FLOOR; }
// Negative keywords. `always` terms reject wherever they appear (condition, wrong spec, another kind of product);
// `item` terms reject only when the listing IS that item: they come before the product's own noun, or the noun is missing.
// A product that comes with one ("Monitor ... com suporte", "RTX 3060 Dual Fan") is still the product.
// Only new, sealed products: used, refurbished, open-box, display and mining items are rejected in every store.
const USED_TERMS = ['usado', 'usada', 'seminovo', 'seminova', 'semi novo', 'semi nova', 'recondicionado', 'recondicionada', 'refurbished', 'open box', 'vitrine', 'mostruario', '95 novo', '98 novo', '99 novo', 'second hand', 'pre owned', 'minerada', 'mineracao', 'sem caixa', 'oem sem caixa'];
const GLOBAL_ALWAYS = [...USED_TERMS, 'no box', 'caixa vazia', 'somente caixa', 'apenas caixa', 'defeito', 'sucata', 'no estado', 'retirada de pecas', 'carcaca'];
const GLOBAL_ITEM = ['manual', 'adesivo', 'banner', 'poster', 'suporte', 'capa', 'case', 'bolsa', 'bag', 'pelicula', 'cabo', 'adaptador', 'extensor', 'riser', 'parafuso', 'kit limpeza'];
const KIND_RULES: Record<ArtKind, { noun: RegExp | null; always: string[]; item: string[] }> = {
  gpu: { noun: /\b(placa de video|placa grafica|rtx|gtx|radeon|geforce)\b/, always: ['pc completo', 'computador gamer', 'notebook', 'laptop', 'egpu'], item: ['backplate', 'cooler', 'fan', 'ventoinha', 'waterblock', 'dissipador', 'cabo riser', 'suporte gpu', 'holder', 'dock'] },
  ram: { noun: /\b(memoria|memory|ram)\b/, always: ['sodimm', 'so dimm', 'notebook', 'laptop', 'macbook', 'ecc', 'servidor', 'registrada', 'proliant', 'poweredge'], item: ['dissipador', 'heatsink', 'rgb cover', 'armadura'] },
  ssd: { noun: /\bssd\b/, always: ['gaveta', 'enclosure', 'clonador', 'externo', 'portatil', '120gb', '240gb', '256gb', '480gb', '500gb', '512gb'], item: ['case', 'adaptador', 'dissipador', 'heatsink', 'cabo sata', 'dock'] },
  gamepad: { noun: /\b(controle|controlador|gamepad|joystick)\b/, always: [], item: ['case', 'capa', 'silicone', 'grip', 'thumbstick', 'analogico', 'botao', 'bateria', 'cabo', 'receptor', 'dongle', 'base', 'dock', 'carregador', 'pelicula', 'adesivo', 'skin'] },
  headset: { noun: /\b(headset|fone|headphone)\b/, always: [], item: ['earpad', 'almofada', 'espuma', 'microfone', 'cabo', 'dongle', 'receptor', 'suporte', 'stand', 'case', 'capa'] },
  monitor: { noun: /\bmonitor\b/, always: ['tela quebrada', 'display reposicao'], item: ['suporte', 'braco articulado', 'pistao', 'base', 'pedestal', 'fonte', 'cabo displayport', 'cabo hdmi', 'pelicula', 'filtro de privacidade', 'luz', 'lightbar', 'barra de led'] },
  console: { noun: /\bconsoles?\b/, always: ['pulse 3d', 'psvr2', 'portal'], item: ['controle', 'dualsense', 'jogo', 'midia fisica', 'capa', 'faceplate', 'tampa', 'base vertical', 'estacao de carregamento', 'headset', 'adesivo', 'skin', 'cooler', 'bolsa', 'mochila'] },
  generic: { noun: null, always: [], item: [] },
};
// Books and comics carry their own lists: the general ones would reject real titles and bindings ("capa dura", "manual", "box").
const BOOK_RULES = { noun: /\b(livros?|box|hqs?|mangas?|omnibus|graphic novel|edicao|volume|vol|capa dura|capa comum|brochura)\b/, always: [...USED_TERMS, 'resumo', 'fichamento', 'guia de estudo nao oficial', 'ebook', 'e book', 'edicao kindle', 'edicao digital', 'audiolivro', 'audiobook', 'audible'], item: ['marca pagina', 'marcador de pagina', 'marcadores de pagina', 'ecobag', 'caneca', 'camiseta', 'poster', 'adesivo', 'botton', 'chaveiro', 'caderno', 'agenda', 'fichario', 'capa protetora', 'sleeve', 'saquinho plastico', 'saquinhos plasticos'] };
// Rejects accessories, parts, damaged items and wrong specifications by the listing's title. A term the monitored product's own name carries never blocks.
export function isValidProductTitle(title: string, category: string, productName = ''): boolean {
  const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const candidate = normalize(title); const requested = normalize(productName); const books = category === 'Livros'; const rules = books ? BOOK_RULES : KIND_RULES[category === 'Placas de Vídeo' ? 'gpu' : category === 'Monitores' ? 'monitor' : category === 'Console' ? 'console' : productArtKind(productName, category)];
  const find = (text: string, term: string) => new RegExp(`\\b${term}(s|es)?\\b`).exec(text);
  const always = books ? [...rules.always] : [...GLOBAL_ALWAYS, ...rules.always]; const item = books ? [...rules.item] : [...GLOBAL_ITEM, ...rules.item];
  // A DDR3 1333MHz module is neither another generation nor another frequency.
  if (rules === KIND_RULES.ram && /\bddr3\b/.test(requested)) {
    always.push('ddr4', 'ddr5');
    if (/\b1333\b|1333\s?mhz/.test(requested)) { always.push('1600 ?mhz', '1866 ?mhz'); if (!/\bddr3\b/.test(candidate) || !/1333|pc3l? 10600/.test(candidate)) return false; }
  }
  if (always.some(term => !find(requested, term) && find(candidate, term))) return false;
  const noun = rules.noun?.exec(candidate)?.index ?? -1;
  return !item.some(term => { if (find(requested, term)) return false; const hit = find(candidate, term); return !!hit && (noun < 0 || hit.index < noun); });
}
