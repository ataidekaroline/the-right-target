import { describe, expect, it } from 'vitest';
import { parseAliexpressOffers } from '@/lib/prices.server';
import { aliexpressAllowed, confirmTwice, isProductUrl, priceStatus, storeForUrl, type Offer } from '@/lib/monitor';

function item(id: string, title: string, price: number, brandPlus: boolean, currency = 'BRL', rating?: number, sold?: string) {
  return { ...(rating !== undefined ? { evaluation: { starRating: rating } } : {}), ...(sold !== undefined ? { trade: { tradeDesc: `${sold}  vendido(s)`, ...(/^\d+$/.test(sold) ? { realTradeCount: sold } : {}) } } : {}), productId: id, title: { displayTitle: title }, prices: { salePrice: { currencyCode: currency, minPrice: price } }, image: { imgUrl: '//img.example/a.jpg' }, sellingPoints: [{ sellingPointTagId: 'm0000376' }, ...(brandPlus ? [{ sellingPointTagId: 'common_brand_plus_atm' }] : [])] };
}
function page(items: unknown[]) { return `<script>window._dida_config_._init_data_= { data: ${JSON.stringify({ data: { root: { fields: { mods: { itemList: { content: items } } } } } })} }</script>`; }
function offer(url: string, price: number, original: number | null = null): Offer { return { title: 'Oferta', store: 'KaBuM!', price, original_price: original, payment_condition: 'Pix', url, image_url: null }; }
const term = 'Controle Sem Fio 8BitDo Ultimate 2';

describe('AliExpress: Marcas+ ou vendedor confiável', () => {
  const name = 'Controle sem fio 8BitDo Ultimate 2';
  it('aceita nota de 4,6 ou mais, e recusa nota menor e anúncio sem nota e sem selo', () => {
    const offers = parseAliexpressOffers(page([item('1', name, 300, false, 'BRL', 4.8, '2K+'), item('2', name, 290, false, 'BRL', 4.6, '5000'), item('6', name, 265, false, 'BRL', 4.5, '9000'), item('3', name, 280, false, 'BRL', 4.9, '40'), item('5', name, 270, false, 'BRL', undefined, '900')]), term);
    expect(offers?.map(o => o.url)).toEqual(['https://pt.aliexpress.com/item/3.html', 'https://pt.aliexpress.com/item/2.html', 'https://pt.aliexpress.com/item/1.html']);
    expect(offers?.[1]?.payment_condition).toContain('nota 4,6 · 5 mil+ vendas');
  });
  it('aceita loja oficial sem nota e mantém até quatro vendedores, do menor preço ao maior', () => {
    const official = { ...item('20', name, 305, false), sellingPoints: [{ sellingPointTagId: 'x', tagContent: { tagText: 'Loja Oficial' } }] };
    const offers = parseAliexpressOffers(page([official, item('21', name, 300, false, 'BRL', 4.8, '9'), item('22', name, 310, false, 'BRL', 4.7, '9'), item('23', name, 320, false, 'BRL', 4.9, '9'), item('24', name, 330, false, 'BRL', 4.9, '9')]), term);
    expect(offers?.map(o => o.price)).toEqual([300, 305, 310, 320]);
    expect(offers?.[1]?.payment_condition).toContain('Loja Oficial');
  });
  it('consulta o AliExpress só em Controles & Periféricos e Armazenamento & RAM', () => {
    expect(aliexpressAllowed('Controles & Periféricos')).toBe(true); expect(aliexpressAllowed('Armazenamento & RAM')).toBe(true);
    for (const category of ['Placas de Vídeo', 'Smartphones', 'Notebooks', 'Notebook Gamer', 'Outros Eletrônicos', 'Console', 'Monitores', 'Livros', 'Instrumentos Musicais', 'Tablets', 'Outros']) expect(aliexpressAllowed(category), category).toBe(false);
    expect(aliexpressAllowed(null)).toBe(false);
  });
  it('inclui anúncio enviado do Brasil junto aos internacionais e o identifica', () => {
    const local = { ...item('8', name, 310, false, 'BRL', 4.7, '300'), sellingPoints: [{ sellingPointTagId: 'x', tagContent: { tagText: 'Do Brasil' } }] };
    const offers = parseAliexpressOffers(page([local, item('9', name, 300, false, 'BRL', 4.8, '300')]), term);
    expect(offers?.map(o => o.price)).toEqual([300, 310]);
    expect(offers?.[1]?.payment_condition).toContain('Do Brasil'); expect(offers?.[0]?.payment_condition).not.toContain('Do Brasil');
  });
  it('mantém o anúncio indicado pelo link mesmo abaixo do piso, mas só se o vendedor for confiável', () => {
    const items = [item('10', name, 90, false, 'BRL', 4.8, '2K+'), item('11', name, 80, false, 'BRL', 4.2, '2K+'), item('12', name, 300, true)];
    const links = ['https://pt.aliexpress.com/item/10.html?src=google', 'https://pt.aliexpress.com/item/11.html'];
    expect(parseAliexpressOffers(page(items), term, 200, links)?.map(o => o.price)).toEqual([90, 300]);
    expect(parseAliexpressOffers(page(items), term, 200)?.map(o => o.price)).toEqual([300]);
  });
  it('aceita anúncios com selo Marcas+ e recusa os sem selo e sem avaliação', () => {
    const offers = parseAliexpressOffers(page([item('1', 'Controle sem fio 8BitDo Ultimate 2', 300, true), item('2', 'Controle sem fio 8BitDo Ultimate 2', 250, false)]), term);
    expect(offers?.map(o => o.url)).toEqual(['https://pt.aliexpress.com/item/1.html']);
  });
  it('aceita anúncios com selo Choice', () => {
    const choice = { ...item('7', name, 300, false), sellingPoints: [{ sellingPointTagId: 'choice_atm' }] };
    expect(parseAliexpressOffers(page([choice]), term)?.[0]?.payment_condition).toContain('Choice');
  });
  it('recusa preços que não estão em reais', () => { expect(parseAliexpressOffers(page([item('1', 'Controle sem fio 8BitDo Ultimate 2', 42, true, 'GBP')]), term)).toEqual([]); });
  it('descarta variações e acessórios muito abaixo do preço típico ou do piso', () => {
    const items = [item('1', 'Controle 8BitDo Ultimate 2 sem fio', 300, true), item('2', 'Controle 8BitDo Ultimate 2 sem fio', 320, true), item('3', 'Controle 8BitDo Ultimate 2 sem fio', 40, true)];
    expect(parseAliexpressOffers(page(items), term)?.map(o => o.price)).toEqual([300, 320]);
    expect(parseAliexpressOffers(page(items), term, 310)?.map(o => o.price)).toEqual([320]);
  });
  it('não trata página bloqueada como resultado vazio', () => { expect(parseAliexpressOffers('<h1>captcha</h1>', term)).toBeNull(); });
  it('reconhece o link do produto e recusa a página de busca', () => {
    expect(storeForUrl('https://pt.aliexpress.com/item/1005004698856770.html')).toBe('AliExpress');
    expect(isProductUrl('https://pt.aliexpress.com/item/1005004698856770.html')).toBe(true);
    expect(isProductUrl('https://pt.aliexpress.com/w/wholesale-rtx.html')).toBe(false);
  });
});
describe('Dupla verificação de preços', () => {
  it('mantém apenas ofertas com o mesmo valor nas duas leituras', () => {
    const first = [offer('https://kabum.com.br/produto/1/a', 100), offer('https://kabum.com.br/produto/2/b', 200), offer('https://kabum.com.br/produto/3/c', 300, 400)];
    const second = [offer('https://kabum.com.br/produto/1/a', 100), offer('https://kabum.com.br/produto/2/b', 210), offer('https://kabum.com.br/produto/3/c', 300, 450)];
    expect(confirmTwice(first, second).map(o => o.price)).toEqual([100]);
  });
  it('descarta oferta que some na segunda leitura', () => { expect(confirmTwice([offer('https://kabum.com.br/produto/1/a', 100)], [])).toEqual([]); });
});
describe('Mensagem do preço no card', () => {
  const at = (day: number) => `2026-12-${day}T15:00:00.000Z`;
  it('informa quando o preço não mudou', () => { expect(priceStatus([{ price: 100, recorded_at: at(11) }, { price: 100, recorded_at: at(12) }], at(12))?.text).toBe('Sem alteração de preço'); });
  it('informa aumento e queda', () => {
    expect(priceStatus([{ price: 100, recorded_at: at(11) }, { price: 120, recorded_at: at(12) }], at(12))?.tone).toBe('up');
    expect(priceStatus([{ price: 100, recorded_at: at(11) }, { price: 90, recorded_at: at(12) }], at(12))?.tone).toBe('down');
  });
  it('avisa que o preço foi mantido quando a última busca não confirmou valor', () => { expect(priceStatus([{ price: 100, recorded_at: at(11) }], at(12))?.tone).toBe('kept'); });
  it('não exibe mensagem sem histórico', () => { expect(priceStatus([], at(12))).toBeNull(); });
});
