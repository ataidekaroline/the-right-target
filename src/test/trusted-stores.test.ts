import { describe, expect, it } from 'vitest';
import { extractJsonOffer, extractMarkupOffer } from '@/lib/prices.server';
import { STORES, isProductUrl, storeForUrl, storeTag } from '@/lib/monitor';

const term = 'RTX 5060';
const title = 'Placa de Vídeo Galax GeForce RTX 5060 1-Click OC 8GB';
const head = (url: string, extra = '') => `<meta property="og:title" content="Placa de V&#xED;deo Galax GeForce RTX 5060 1-Click OC 8GB"><meta property="og:url" content="${url}"><meta property="og:image" content="https://img.example/a.jpg">${extra}`;

describe('Lista de lojas confiáveis', () => {
  it('reconhece as quinze lojas pelo domínio', () => {
    const links: [string, string][] = [['https://www.amazon.com.br/Placa/dp/B09729YMPT', 'Amazon BR'], ['https://www.gigantec.com.br/placa-de-video-zotac-rtx-5060.html', 'Gigantec'], ['https://patoloco.com.br/placa-de-video-galax-rtx-5060-8gb', 'Patoloco'], ['https://www.gkinfostore.com.br/placa-de-video-rtx-5060.html', 'GK InfoStore'], ['https://www.waz.com.br/placa-de-video-rtx5060-131421-html/p', 'WAZ'], ['https://www.guerradigital.com.br/produtos/msi-rtx-5060-ventus/', 'Guerra Digital'], ['https://www.inpower.com.br/placa-de-video-msi-geforce-rtx-5060', 'Inpower'], ['https://www.fgtec.com.br/placa-de-video-msi-geforce-rtx-5060', 'FGTEC'], ['https://www.magazineluiza.com.br/placa-rtx-5060/p/fd1e22f440/in/pcvd/', 'Magalu']];
    for (const [url, store] of links) { expect(storeForUrl(url), url).toBe(store); expect(isProductUrl(url), url).toBe(true); }
    expect(STORES).toHaveLength(15);
  });
  it('não trata busca, categoria ou marca como produto', () => {
    for (const url of ['https://www.amazon.com.br/s?k=rtx+5060', 'https://www.magazineluiza.com.br/busca/rtx+5060/', 'https://patoloco.com.br/produtos/placa-de-video', 'https://www.gkinfostore.com.br/marca/cooler-master.html', 'https://www.waz.com.br/hardware/placa-de-video']) expect(isProductUrl(url), url).toBe(false);
  });
  it('identifica a origem da captura na etiqueta do card', () => {
    expect(storeTag('Amazon BR')).toBe('Amazon BR');
    expect(storeTag('AliExpress', 'Marcas+ · preço anunciado')).toBe('AliExpress Marcas+');
    expect(storeTag('AliExpress', 'Vendedor bem avaliado · nota 4,8')).toBe('AliExpress 4.6★+');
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
  it('aceita no Magalu apenas o que é vendido e entregue pelo Magalu', () => {
    const url = 'https://www.magazineluiza.com.br/placa-galax-rtx-5060/p/fd1e22f440/in/pcvd/';
    const page = (seller: string) => `<script type="application/ld+json">${JSON.stringify({ '@type': 'Product', name: title, offers: { '@type': 'Offer', availability: 'https://schema.org/InStock', price: '3765.27', priceCurrency: 'BRL', url } })}</script><p>Vendido e entregue por <span role="button">${seller}</span></p>`;
    expect(extractJsonOffer(page('Magalu'), term, url)?.price).toBe(3765.27);
    expect(extractJsonOffer(page('Webcontinental Marketplace'), term, url)).toBeNull();
  });
  it('recusa oferta agregada cujos itens estão todos sem estoque', () => {
    const url = 'https://www.waz.com.br/placa-de-video-galax-rtx-5060-131730-htm/p';
    const page = (stock: string) => `<script type="application/ld+json">${JSON.stringify({ '@type': 'Product', name: title, offers: { '@type': 'AggregateOffer', lowPrice: 3399.99, priceCurrency: 'BRL', offers: [{ '@type': 'Offer', price: 3399.99, availability: `http://schema.org/${stock}` }] } })}</script>`;
    expect(extractJsonOffer(page('InStock'), term, url)?.price).toBe(3399.99);
    expect(extractJsonOffer(page('OutOfStock'), term, url)).toBeNull();
  });
});
