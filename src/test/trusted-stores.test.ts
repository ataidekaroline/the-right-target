import { describe, expect, it } from 'vitest';
import { amazonPrices, extractJsonOffer, extractMarkupOffer } from '@/lib/prices.server';
import { CATEGORIES, STORES, canonicalOfferUrl, isProductUrl, storeForUrl, storeTag } from '@/lib/monitor';

const term = 'RTX 5060';
const title = 'Placa de Vídeo Galax GeForce RTX 5060 1-Click OC 8GB';
const head = (url: string, extra = '') => `<meta property="og:title" content="Placa de V&#xED;deo Galax GeForce RTX 5060 1-Click OC 8GB"><meta property="og:url" content="${url}"><meta property="og:image" content="https://img.example/a.jpg">${extra}`;

describe('Lista de lojas confiáveis', () => {
  it('reconhece as quinze lojas pelo domínio', () => {
    const links: [string, string][] = [['https://www.amazon.com.br/Placa/dp/B09729YMPT', 'Amazon BR'], ['https://www.gigantec.com.br/placa-de-video-zotac-rtx-5060.html', 'Gigantec'], ['https://patoloco.com.br/placa-de-video-galax-rtx-5060-8gb', 'Patoloco'], ['https://www.gkinfostore.com.br/placa-de-video-rtx-5060.html', 'GK InfoStore'], ['https://www.waz.com.br/placa-de-video-rtx5060-131421-html/p', 'WAZ'], ['https://www.guerradigital.com.br/produtos/msi-rtx-5060-ventus/', 'Guerra Digital'], ['https://www.inpower.com.br/placa-de-video-msi-geforce-rtx-5060', 'Inpower'], ['https://www.fgtec.com.br/placa-de-video-msi-geforce-rtx-5060', 'FGTEC'], ['https://www.magazineluiza.com.br/placa-rtx-5060/p/fd1e22f440/in/pcvd/', 'Magalu']];
    for (const [url, store] of links) { expect(storeForUrl(url), url).toBe(store); expect(isProductUrl(url), url).toBe(true); }
    expect(STORES).toHaveLength(52);
    const added: [string, string][] = [['https://shop.samsung.com/br/galaxy-s26-ultra/p', 'Samsung'], ['https://www.motorola.com.br/smartphone-motorola-edge-70-pro/p', 'Motorola'], ['https://www.lenovo.com/br/pt/p/laptops/loq/lenovo-loq-15irx9/83dv00kvbr', 'Lenovo'], ['https://www.casasbahia.com.br/smartphone-motorola-edge-70-pro/p/55067890', 'Casas Bahia'], ['https://br-store.acer.com/notebook-gamer-acer-nitro-v15', 'Acer'], ['https://www.dell.com/pt-br/shop/notebook-gamer-dell-g15/spd/g-series-15-5530', 'Dell'], ['https://www.comix.com.br/batman-ano-um-capa-dura.html', 'Comix'], ['https://www.ninjasom.com.br/guitarra-fender-player-stratocaster', 'Ninja Som']];
    for (const [url, store] of added) { expect(storeForUrl(url), url).toBe(store); expect(isProductUrl(url), url).toBe(true); }
    expect(isProductUrl('https://www.lenovo.com/us/en/p/laptops/loq/lenovo-loq-15irx9')).toBe(false); expect(isProductUrl('https://www.dell.com/en-us/shop/dell-g15/spd/g-series-15-5530')).toBe(false);
  });
  it('não trata busca, categoria ou marca como produto', () => {
    for (const url of ['https://www.amazon.com.br/s?k=rtx+5060', 'https://www.magazineluiza.com.br/busca/rtx+5060/', 'https://patoloco.com.br/produtos/placa-de-video', 'https://www.gkinfostore.com.br/marca/cooler-master.html', 'https://www.waz.com.br/hardware/placa-de-video']) expect(isProductUrl(url), url).toBe(false);
  });
  it('identifica a origem da captura na etiqueta do card', () => {
    expect(storeTag('Amazon BR')).toBe('Amazon BR');
    expect(storeTag('AliExpress', 'Marcas+ · preço anunciado')).toBe('AliExpress Marcas+');
    expect(storeTag('AliExpress', 'Vendedor bem avaliado · nota 4,8')).toBe('AliExpress 4.6★+');
    expect(storeTag('AliExpress', 'Loja Oficial · preço anunciado')).toBe('AliExpress Loja Oficial');
  });
});
describe('Leitura de preço nas novas lojas', () => {
  it('lê o preço à vista no Pix e o estoque marcados na página', () => {
    const url = 'https://patoloco.com.br/placa-de-video-galax-rtx-5060-1-click-oc-8gb';
    const page = (stock: string) => head(url) + `<span itemprop="price" content="3348.19">3.348,19</span><small>à vista</small><span>no PIX ou Boleto</span><link itemprop="availability" href="http://schema.org/${stock}" />`;
    expect(extractJsonOffer(page('InStock'), term, url)).toMatchObject({ price: 3348.19, condition: 'À vista no Pix', name: title });
    expect(extractJsonOffer(page('OutOfStock'), term, url)).toBeNull();
  });
  it('não usa o preço de uma página que não é a do link pedido', () => {
    const url = 'https://patoloco.com.br/placa-de-video-galax-rtx-5060-1-click-oc-8gb';
    const page = head('https://patoloco.com.br/outra-placa-de-video-rtx-5060-qualquer') + '<span itemprop="price" content="100">100</span><link itemprop="availability" href="http://schema.org/InStock" />';
    expect(extractMarkupOffer(page, term, url)).toBeNull();
  });
  it('recusa produto fora de estoque e sem sinal de estoque', () => {
    const url = 'https://www.fgtec.com.br/placa-de-video-galax-geforce-rtx-5060-8gb';
    const price = '<meta property="product:price:amount" content="3482.34"/><meta property="product:price:currency" content="BRL"/>';
    const stock = (state: string) => `<p class="flex stock ${state}" title="Disponibilidade">x</p>`;
    expect(extractMarkupOffer(head(url, price) + stock('available'), term, url)?.price).toBe(3482.34);
    expect(extractMarkupOffer(head(url, price) + stock('unavailable'), term, url)).toBeNull();
    expect(extractMarkupOffer(head(url, price), term, url)).toBeNull();
  });
  it('lê o preço no Pix da Guerra Digital somente com a variação disponível', () => {
    const url = 'https://www.guerradigital.com.br/produtos/galax-geforce-rtx-5060-1-click-oc/';
    const page = (available: boolean) => head(url) + `<script>LS.variants = [{"available":${available},"price_number":2850}];</script><h2 id="price_display" data-product-price="245100">R$2.451,00</h2><h4>À vista no PIX com 14% off</h4>`;
    expect(extractMarkupOffer(page(true), term, url)).toMatchObject({ price: 2451, original: 2850, condition: 'À vista no Pix' });
    expect(extractMarkupOffer(page(false), term, url)).toBeNull();
  });
  it('lê a Amazon e informa quem vende', () => {
    const url = 'https://www.amazon.com.br/Placa-Galax/dp/B09729YMPT';
    const page = (seller: string, stock = 'Em estoque') => `<link rel="canonical" href="${url}"><span id="productTitle"> ${title} </span><div id="corePriceDisplay_desktop_feature_div"><span class="a-price-whole">3.779<span class="a-price-decimal">,</span></span><span class="a-price-fraction">99</span></div><div id="availability"><span>${stock}</span></div><div offer-display-feature-name="desktop-merchant-info" data-csa-c-slot-id="odf-feature-text-desktop-merchant-info"><span>${seller}</span></div>`;
    expect(extractJsonOffer(page('Amazon.com.br'), term, url)).toMatchObject({ price: 3779.99, condition: 'Vendido e entregue por Amazon.com.br · confirme pagamento' });
    expect(extractJsonOffer(page('Loja Parceira'), term, url)?.condition).toContain('parceiro');
    expect(extractJsonOffer(page('Amazon.com.br', 'Não disponível'), term, url)).toBeNull();
  });
  it('informa quem vende no Magalu, para aceitar parceiros apenas em livros', () => {
    const url = 'https://www.magazineluiza.com.br/placa-galax-rtx-5060/p/fd1e22f440/in/pcvd/';
    const page = (seller: string) => `<script type="application/ld+json">${JSON.stringify({ '@type': 'Product', name: title, offers: { '@type': 'Offer', availability: 'https://schema.org/InStock', price: '3765.27', priceCurrency: 'BRL', url } })}</script><p>Vendido e entregue por <span role="button">${seller}</span></p>`;
    expect(extractJsonOffer(page('Magalu'), term, url)?.price).toBe(3765.27);
    expect(extractJsonOffer(page('Magalu'), term, url)?.condition).toBe('Vendido e entregue por Magalu · confirme pagamento');
    const partner = `<script type="application/ld+json">${JSON.stringify({ '@type': 'Product', name: title, offers: { '@type': 'Offer', availability: 'https://schema.org/InStock', price: '29.99', priceCurrency: 'BRL', url } })}</script><p data-testid="seller-label">Vendido por <span role="button">Sebo Mania</span> e entregue por <span data-testid="delivery-label">Magalu</span></p>`;
    expect(extractJsonOffer(partner, term, url)).toMatchObject({ price: 29.99, condition: 'Vendido por Sebo Mania no Magalu · entregue por Magalu · confirme vendedor e pagamento' });
    expect(extractJsonOffer(page('Magalu').replace(/<p>.*<\/p>/, ''), term, url)).toBeNull();
  });
  it('recusa oferta agregada cujos itens estão todos sem estoque', () => {
    const url = 'https://www.waz.com.br/placa-de-video-galax-rtx-5060-131730-htm/p';
    const page = (stock: string) => `<script type="application/ld+json">${JSON.stringify({ '@type': 'Product', name: title, offers: { '@type': 'AggregateOffer', lowPrice: 3399.99, priceCurrency: 'BRL', offers: [{ '@type': 'Offer', price: 3399.99, availability: `http://schema.org/${stock}` }] } })}</script>`;
    expect(extractJsonOffer(page('InStock'), term, url)?.price).toBe(3399.99);
    expect(extractJsonOffer(page('OutOfStock'), term, url)).toBeNull();
  });
  it('lê na Amazon o preço a pagar e guarda o preço riscado só como original', () => {
    const url = 'https://www.amazon.com.br/dp/B0G4SL3W21';
    const toPay = '<span class="a-price aok-align-center priceToPay"><span class="a-offscreen"> </span><span aria-hidden="true"><span class="a-price-symbol">R$</span><span class="a-price-whole">899<span class="a-price-decimal">,</span></span><span class="a-price-fraction">00</span></span></span>';
    const struck = '<span class="a-price a-text-price" data-a-strike="true"><span class="a-offscreen">R$&nbsp;1.149,00</span><span aria-hidden="true">R$&nbsp;1.149,00</span></span>';
    const page = (prices: string) => `<link rel="canonical" href="${url}"><span id="productTitle"> Amazon Kindle 16 GB, tela de 6" </span><div id="corePriceDisplay_desktop_feature_div">${prices}<span class="basisPriceLegalMessage"></span></div><div id="availability"><span>Em estoque</span></div><div data-csa-c-slot-id="odf-feature-text-desktop-merchant-info"><span>Amazon.com.br</span></div>`;
    expect(amazonPrices(page(struck + toPay))).toEqual({ price: 899, original: 1149 });
    expect(amazonPrices(page(toPay + struck))).toEqual({ price: 899, original: 1149 });
    // Without a struck price on the page, no discount is invented.
    expect(amazonPrices(page(toPay))).toEqual({ price: 899, original: null });
    // A link the user registered is the product, even when its title differs from the card name.
    expect(extractJsonOffer(page(toPay), 'Kindle Paperwhite 16GB', url)).toBeNull();
    // A delivery notice instead of "Em estoque" still counts when the buy button is there.
    expect(extractJsonOffer(page(struck + toPay).replace('<span>Em estoque</span>', '<span>Entrega após o Natal</span><input id="add-to-cart-button" type="submit">'), 'Kindle 16GB', url)?.price).toBe(899);
    expect(extractJsonOffer(page(toPay).replace('<span>Em estoque</span>', '<span>Entrega após o Natal</span>'), 'Kindle 16GB', url)).toBeNull();
    expect(extractJsonOffer(page(struck + toPay), 'Kindle Paperwhite 16GB', url, true)).toMatchObject({ price: 899, original: 1149, condition: 'Vendido e entregue por Amazon.com.br · preço promocional à vista' });
  });
  it('reduz o link da Amazon ao código do produto', () => {
    expect(canonicalOfferUrl('https://www.amazon.com.br/dp/B0G4SL3W21?pd_rd_w=KFAAj&ref_=febr_l_p_r0_ttl&th=1')).toBe('https://www.amazon.com.br/dp/B0G4SL3W21');
    expect(canonicalOfferUrl('https://www.amazon.com.br/Kindle/gp/product/B0G4SL3W21/ref=x')).toBe('https://www.amazon.com.br/dp/B0G4SL3W21');
    expect(canonicalOfferUrl('https://www.kabum.com.br/produto/989702/ps5?x=1')).toBe('https://www.kabum.com.br/produto/989702/ps5?x=1');
  });
  it('oferece as quatro categorias novas', () => {
    for (const category of ['Outros Eletrônicos', 'Smartphones', 'Tablets', 'Instrumentos Musicais']) expect(CATEGORIES).toContain(category);
  });
});
