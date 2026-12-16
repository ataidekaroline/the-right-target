import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { collectOffers } from '@/lib/prices.server';

const links = [
  'https://www.kabum.com.br/produto/123/rtx-5060',
  'https://www.pichau.com.br/placa-rtx-5060',
  'https://www.terabyteshop.com.br/produto/123/rtx-5060',
  'https://www.mercadolivre.com.br/placa/p/MLB123',
  'https://shopee.com.br/placa-i.123.456',
];
function mockSearch(searchFails = false, blockedDomain = '', scrapeSuccess = false) {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes('firecrawl/v2/scrape')) {
      const body = JSON.parse(String(init?.body)) as { url: string };
      return Response.json({ success:true, data:{rawHtml: scrapeSuccess ? '<script type="application/ld+json">'+JSON.stringify({ '@type':'Product',name:'Placa RTX 5060',offers:{priceCurrency:'BRL',price:2399.99,url:body.url} })+'</script>' : '<h1>Login Necessário</h1>'} });
    }
    if (url.includes('udc_serper/search') || url.includes('google.serper.dev')) {
      const body = JSON.parse(String(init?.body)) as { q: string };
      expect(body.q).not.toContain('site:');
      if (searchFails) return new Response('Service unavailable', { status: 503 });
      return Response.json({ organic: [...links.map(link => ({ title: 'Placa RTX 5060', link })), { title: 'Placa RTX 5060', link: 'https://www.americanas.com.br/produto/rtx-5060' }] });
    }
    if (url.includes('aliexpress.com')) return new Response('<script>window._dida_config_._init_data_= { data: ' + JSON.stringify({ data: { root: { fields: { mods: { itemList: { content: [] } } } } } }) + ' }</script>');
    if (blockedDomain && url.includes(blockedDomain)) return new Response('<h1>Login Necessário</h1>');
    return new Response('<script type="application/ld+json">' + JSON.stringify({ '@type': 'Product', name: 'Placa RTX 5060', offers: { priceCurrency: 'BRL', price: 2499.99, availability: 'https://schema.org/InStock', url } }) + '</script>');
  });
}
beforeEach(() => { vi.stubEnv('UDC_SERPER_API_KEY', 'test-only'); vi.stubEnv('LOVABLE_API_KEY', 'test-only'); vi.stubEnv('FIRECRAWL_API_KEY','test-only'); });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });
describe('Coleta nas lojas confiáveis', () => {
  it('busca pelo nome em poucas consultas e filtra os resultados pela lista de lojas', async () => {
    const fetcher = mockSearch(); vi.stubGlobal('fetch', fetcher);
    const result = await collectOffers('RTX 5060');
    expect(result.offers.map(o => o.store)).toEqual(['KaBuM!', 'Pichau', 'TerabyteShop', 'Mercado Livre', 'Shopee']);
    const searches = fetcher.mock.calls.filter(([url]) => String(url).includes('serper')); expect(searches).toHaveLength(1);
    expect((JSON.parse(String(searches[0]?.[1]?.body)) as { num: number }).num).toBe(10);
  });
  it('não interrompe a atualização quando a busca na web falha: lê o link cadastrado e informa a falha', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {}); vi.stubGlobal('fetch', mockSearch(true));
    const result = await collectOffers('RTX 5060', [links[0] ?? '']);
    expect(result.offers.map(o => o.store)).toEqual(['KaBuM!']); expect(result.summary).toContain('Busca na web indisponível');
  });
  it('lê o link cadastrado e também busca o produto nas demais lojas', async () => {
    vi.stubGlobal('fetch', mockSearch());
    const result = await collectOffers('RTX 5060', ['https://www.amazon.com.br/dp/B0G4SL3W21']);
    expect(result.offers.map(o => o.store)).toEqual(['KaBuM!', 'Pichau', 'TerabyteShop', 'Amazon BR', 'Mercado Livre', 'Shopee']);
  });
  it('não inventa preço para uma página bloqueada e identifica a falta de confirmação', async () => {
    vi.stubGlobal('fetch', mockSearch(false, 'shopee.com.br'));
    const result = await collectOffers('RTX 5060');
    expect(result.offers.some(o => o.store === 'Shopee')).toBe(false);
    expect(result.summary).toContain('Shopee: acesso ou preço não confirmado');
  });
  it('recupera preço estruturado pela leitura adicional quando o acesso direto falha', async () => {
    const fetcher = mockSearch(false, 'terabyteshop.com.br', true); vi.stubGlobal('fetch',fetcher);
    const result = await collectOffers('RTX 5060');
    expect(result.offers.find(o => o.store === 'TerabyteShop')?.price).toBe(2399.99);
    expect(fetcher.mock.calls.filter(([url, init]) => String(url).includes('firecrawl/v2/scrape') && !/search\?q=|busca\?str=/.test(String(init?.body)))).toHaveLength(1);
  });
  it('não consulta o AliExpress fora das categorias permitidas', async () => {
    const fetcher = mockSearch(); vi.stubGlobal('fetch', fetcher);
    await collectOffers('RTX 5060', [], 0, 'Placas de Vídeo');
    expect(fetcher.mock.calls.some(([url]) => String(url).includes('aliexpress'))).toBe(false);
    await collectOffers('RTX 5060', [], 0, 'Controles & Periféricos');
    expect(fetcher.mock.calls.some(([url]) => String(url).includes('aliexpress'))).toBe(true);
  });
});
