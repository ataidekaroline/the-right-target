import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseShopeeOffers, shopeeAuthorization } from '@/lib/shopee.server';
import { collectOffers } from '@/lib/prices.server';

const nodes = [
  { itemId: 111, shopId: 22, productName: 'Placa de Vídeo RTX 5060 8GB Galax', priceMin: '3299.90', priceMax: '3299.90', imageUrl: 'https://cf.shopee.com.br/a.jpg' },
  { itemId: '333', shopId: '44', productName: 'Placa de Vídeo RTX 5060 8GB PCYes', priceMin: '3499.00', priceMax: '3499.00' },
  { itemId: 555, shopId: 66, productName: 'Placa de Vídeo RTX 5060 8GB anúncio de peça', priceMin: '199.00', priceMax: '3400.00' },
  { itemId: 777, shopId: 88, productName: 'Cabo para RTX 5060', priceMin: '30.00', priceMax: '30.00' },
];
const body = { data: { productOfferV2: { nodes } } };
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });
describe('Shopee pela API de afiliados', () => {
  it('assina o pedido com SHA256 de App ID, horário, corpo e Secret', async () => {
    // sha256("123" + "1700000000" + "{}" + "abc")
    const { createHash } = await import('node:crypto');
    const expected = createHash('sha256').update('1231700000000{}abc').digest('hex');
    expect(await shopeeAuthorization('123', 'abc', 1700000000, '{}')).toBe(`SHA256 Credential=123, Timestamp=1700000000, Signature=${expected}`);
  });
  it('aceita só o produto pedido, com link exato, e descarta preço de variação muito abaixo do típico', () => {
    expect(parseShopeeOffers(body, 'RTX 5060')?.map(o => [o.url, o.price])).toEqual([['https://shopee.com.br/product/22/111', 3299.9], ['https://shopee.com.br/product/44/333', 3499]]);
  });
  it('não trata uma resposta de erro como lista de produtos', () => {
    expect(parseShopeeOffers({ errors: [{ message: 'Invalid Signature' }] }, 'RTX 5060')).toBeNull();
  });
  it('com credenciais, traz a Shopee pela API sem gastar busca do Serper com ela', async () => {
    vi.stubEnv('UDC_SERPER_API_KEY', 't'); vi.stubEnv('LOVABLE_API_KEY', 't'); vi.stubEnv('SHOPEE_APP_ID', '123'); vi.stubEnv('SHOPEE_APP_SECRET', 'abc');
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('open-api.affiliate.shopee.com.br')) return Response.json(body);
      if (url.includes('udc_serper/search')) { expect(String(init?.body)).not.toContain('shopee'); return Response.json({ organic: [] }); }
      return new Response('', { status: 403 });
    });
    vi.stubGlobal('fetch', fetcher);
    const result = await collectOffers('RTX 5060');
    expect(result.offers.map(o => [o.store, o.price])).toEqual([['Shopee', 3299.9], ['Shopee', 3499]]);
    expect(result.summary).toContain('Shopee: 2 oferta(s) confirmada(s)');
  });
});
