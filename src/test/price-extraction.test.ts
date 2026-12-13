import { describe, expect, it } from 'vitest';
import { extractJsonOffer } from '@/lib/prices.server';
const url = 'https://www.kabum.com.br/produto/596281/headset-redragon-h868';
function page(available = true) { return '<div>à vista no PIX</div><script id="__NEXT_DATA__" type="application/json">' + JSON.stringify({ props: { pageProps: { product: { id: 596281, title: 'Headset Sem Fio Redragon Mira H868', available, thumbnail: 'https://images.kabum.com.br/headset.jpg', prices: { price: 340.90, priceWithDiscount: 299.99, discountPercentage: 12 } } } } }) + '</script>'; }
describe('Preços reais anunciados pela loja', () => {
  it('usa Pix da Pichau apenas do produto exato e em estoque', () => {
    const link = 'https://www.pichau.com.br/placa-rtx-5060';
    const product = { name:'Placa RTX 5060', url_key:'placa-rtx-5060', stock_status:'IN_STOCK', pichau_prices:{ avista:2499.99, avista_method:'PIX', final_price:2941.16 } };
    const html = '<script>self.__next_f.push('+JSON.stringify([1,JSON.stringify({ product })])+')</script>';
    expect(extractJsonOffer(html,'RTX 5060',link)).toMatchObject({ price:2499.99, condition:'À vista no Pix' });
    expect(extractJsonOffer(html.replace('IN_STOCK','OUT_OF_STOCK'),'RTX 5060',link)).toBeNull();
    expect(extractJsonOffer(html,'RTX 5060','https://www.pichau.com.br/outra-placa-rtx-5060')).toBeNull();
  });
  it('usa o preço final no Pix com a condição e o preço original do mesmo produto', () => { expect(extractJsonOffer(page(), 'Headset Redragon Mira H868', url)).toMatchObject({ price: 299.99, original: 340.9, condition: '12% OFF · À vista no Pix' }); });
  it('não aceita produto indisponível', () => { expect(extractJsonOffer(page(false), 'Headset Redragon Mira H868', url)).toBeNull(); });
  it('não aceita dados de outro produto no mesmo documento', () => { expect(extractJsonOffer(page(), 'RTX 5060', url)).toBeNull(); });
  it('não usa preço de uma página de categoria ou produto diferente', () => { expect(extractJsonOffer(page(), 'Headset Redragon Mira H868', 'https://www.kabum.com.br/produto/123/outra-oferta')).toBeNull(); });
  it('não transforma preço de parcela no texto em preço final', () => { expect(extractJsonOffer('<p>12x de R$ 449,90</p>', 'PlayStation 5', 'https://www.mercadolivre.com.br/ps5/p/MLB123')).toBeNull(); });
  it.each(['Pichau', 'Mercado Livre', 'Shopee', 'TerabyteShop'])('extrai preço estruturado de %s sem inventar pagamento', store => {
    const urls: Record<string,string> = { Pichau: 'https://www.pichau.com.br/placa-rtx-5060', 'Mercado Livre': 'https://www.mercadolivre.com.br/placa/p/MLB123', Shopee: 'https://shopee.com.br/placa-i.123.456', TerabyteShop: 'https://www.terabyteshop.com.br/produto/123/placa' };
    const link = urls[store] ?? ''; const html = '<script type="application/ld+json">'+JSON.stringify({ '@type': 'Product', name: 'Placa RTX 5060', offers: { priceCurrency:'BRL', price:'3499.99', availability:'https://schema.org/InStock', url:link } })+'</script>';
    expect(extractJsonOffer(html, 'RTX 5060', link)).toMatchObject({ price:3499.99, original:null, condition:'Preço informado pela loja · confirme pagamento' });
    expect(extractJsonOffer(html.replace('InStock','OutOfStock'), 'RTX 5060', link)).toBeNull();
  });
  it('confirma Pix na Terabyte apenas quando o valor visível é o mesmo do produto', () => {
    const link = 'https://www.terabyteshop.com.br/produto/123/placa'; const html = '<script type="application/ld+json">'+JSON.stringify({ '@type':'Product', name:'Placa RTX 5060', offers:{priceCurrency:'BRL',price:3499.99,url:link} })+'</script><p id="valVista">R$ 3.499,99</p><p>à vista no pix</p>';
    expect(extractJsonOffer(html,'RTX 5060',link)?.condition).toBe('À vista no Pix');
    expect(extractJsonOffer(html.replace('3.499,99','1.000,00'),'RTX 5060',link)?.condition).toContain('confirme pagamento');
  });
  it('não usa dados de recomendação de outro anúncio da mesma loja', () => { const html = '<script type="application/ld+json">'+JSON.stringify({ '@type':'Product',name:'Placa RTX 5060',offers:{priceCurrency:'BRL',price:1000,url:'https://www.pichau.com.br/outra-placa-rtx-5060'} })+'</script>'; expect(extractJsonOffer(html,'RTX 5060','https://www.pichau.com.br/placa-rtx-5060')).toBeNull(); });
});
