import { describe, expect, it } from 'vitest';
import { bestHistory, cheapestPerStore, comparisonOffers, isValidProductTitle, matchesProduct } from '@/lib/monitor';
import { parseKabumSearch, parsePichauSearch, parseTerabyteSearch } from '@/lib/prices.server';

const ps5 = 'PlayStation 5 (825GB ou 1TB - Padrão ou Slim com Controle DualSense)';
describe('Reconhecimento de consoles', () => {
  it('aceita o console pedido em qualquer versão listada como alternativa', () => {
    for (const title of ['Console PS5 Edição Digital com 2 Jogos', 'Console PlayStation 5 Edição Digital 825GB', 'Console Sony Playstation 5 Slim, Com Leitor de Disco, SSD 1TB, Com Controle Sem Fio']) expect(matchesProduct(ps5, title), title).toBe(true);
  });
  it('recusa outra geração, o modelo Pro, controles e acessórios', () => {
    for (const title of ['Console Sony PlayStation 4 Slim 1TB', 'Console PlayStation 5 Pro Sony', 'Controle DualSense PS5 Branco', 'Base de Carregamento Sony, Para Playstation 5, Branco']) expect(matchesProduct(ps5, title), title).toBe(false);
  });
  it('não troca o produto por variação, outro modelo, acessório ou outra marca', () => {
    const controle = 'Controle Sem Fio 8BitDo Ultimate 2';
    expect(matchesProduct(controle, 'Controle 8BitDo Ultimate 2, Wireless, Preto, 81HE02')).toBe(true);
    for (const title of ['Controle 8BitDo Ultimate 2 C, Wireless, Mint, 81HD03', 'Controle 8BitDo Ultimate 2C Wireless', 'Controle 8BitDo Pro 2 Hall Edition, Bluetooth, Preto, 80GJ03', 'Case de Transporte 8BitDo P/ Controle Ultimate BT/Ultimate 2.4 Wireless, 88BF01']) expect(matchesProduct(controle, title), title).toBe(false);
    const gamesir = 'Controle Sem Fio GameSir T4 Nova Lite';
    expect(matchesProduct(gamesir, 'Controle GameSir Nova Lite, Multi-plataforma, Tri-Mode, Verde, GS-T4NL-GREEN')).toBe(true);
    expect(matchesProduct(gamesir, 'Controle De Joystick Gamesir T4 Nova Golden Amarelo')).toBe(false);
    const odyssey = 'Monitor Gamer Curvo Samsung Odyssey G5 34" Ultrawide 165Hz 1ms';
    expect(matchesProduct(odyssey, 'Monitor Gamer Samsung Odyssey G5, 34 Pol, VA, WQHD, 1ms, 165Hz, HDMI/DP, FreeSync Premium, LC34G55TWWLMZD')).toBe(true);
    expect(matchesProduct(odyssey, 'Monitor Gamer Pichau Nexus 34 Pro, 34 Pol, VA, Ultrawide, Curvo, 2k WQHD, 165Hz, HDMI/DP, PG-NXS34PRO-BL01')).toBe(false);
    const ssd = 'SSD 1TB / 960GB (Kingston, MSI, XPG ou SanDisk)';
    expect(matchesProduct(ssd, 'SSD Kingston NV3 1TB M.2 NVMe')).toBe(true);
    expect(matchesProduct(ssd, 'SSD Marca Desconhecida 1TB SATA')).toBe(false);
    expect(matchesProduct('Kit Memória RAM DDR3 Dual Channel (2x4GB ou 2x8GB)', 'Memória DDR3 8GB (2x4GB) 16GB (2x8GB) Kit RAM 1866MHz')).toBe(true);
    expect(matchesProduct('Monitor Gamer LG UltraGear 34" Curvo QuadHD 2K Ultrawide 160Hz 1ms FreeSync Premium MaxxAudio (34G600A)', 'Monitor Gamer LG UltraGear, 34 Pol, VA, Curvo, WQHD, 1ms, 160Hz, FreeSync, HDMI/DP, 34G600A-B')).toBe(true);
    expect(matchesProduct('Monitor Gamer AOC Agon 34" QuadHD Ultrawide Curvo 180Hz 0.5ms (U34G4C)', 'Monitor Gamer AOC Agon Quad 34, 34 Pol, VA, WQHD, 0.5ms, 180Hz, FreeSync Premium, HDMI/DP, U34G4C')).toBe(true);
  });
  it('continua exigindo o modelo citado entre parênteses', () => {
    expect(matchesProduct('Headset Sem Fio Redragon Mira 7.1 (H868)', 'Headset Gamer Sem Fio Redragon Mira H868 Preto')).toBe(true);
    expect(matchesProduct('Headset Sem Fio Redragon Mira 7.1 (H868)', 'Headset Gamer Redragon Zeus X H510')).toBe(false);
  });
});
describe('Busca interna das lojas', () => {
  const item = (name: string, key: string, stock: string, avista: number) => ({ name, url_key: key, stock_status: stock, image: { url: 'https://media.pichau.com.br/a.jpg' }, pichau_prices: { avista, avista_method: 'PIX', final_price: avista + 500 } });
  const pichau = (items: unknown[]) => `<script>self.__next_f.push(${JSON.stringify([1, `2a:["$","$L4b",null,${JSON.stringify({ products: { items } })}]`])})</script>`;
  it('lê da Pichau só o que está em estoque e é o produto pedido, pelo preço no Pix', () => {
    const offers = parsePichauSearch(pichau([item('Console Sony Playstation 5 Slim, Com Leitor de Disco, SSD 1TB', 'console-sony-playstation-5-slim-leitor', 'IN_STOCK', 5599.99), item('Console Sony Playstation 5 Slim, Edicao Digital', 'console-sony-playstation-5-slim-digital', 'OUT_OF_STOCK', 4000), item('Base de Carregamento Razer, Para Playstation 5', 'base-de-carregamento-razer-ps5', 'IN_STOCK', 379.99)]), ps5);
    expect(offers).toEqual([{ title: 'Console Sony Playstation 5 Slim, Com Leitor de Disco, SSD 1TB', store: 'Pichau', price: 5599.99, original_price: null, payment_condition: 'À vista no Pix', url: 'https://www.pichau.com.br/console-sony-playstation-5-slim-leitor', image_url: 'https://media.pichau.com.br/a.jpg' }]);
  });
  it('não trata página bloqueada da Pichau como busca sem resultados', () => { expect(parsePichauSearch('<h1>Access denied</h1>', ps5)).toBeNull(); });
  const card = (id: number, slug: string, title: string, stock: number) => `<div class="product-item" data-tss-product="${id}" data-tss-brand="Sony" data-tss-price="4799.99" data-tss-frete="0" data-tss-estoque="${stock}" data-tss-promo="0"><a class="product-item__name" href="https://www.terabyteshop.com.br/produto/${id}/${slug}" title="${title}"><h2>${title}</h2></a></div>`;
  it('usa da TerabyteShop apenas produtos em estoque', () => {
    const html = card(1, 'console-playstation-5-slim', 'Console Playstation 5 Slim, Mídia Física, 1TB', 3) + card(2, 'console-playstation-5-digital', 'Console Playstation 5 Edição Digital, 825GB', 0) + card(3, 'console-playstation-5-pro', 'Console Playstation 5 Pro, SSD 2TB', 5);
    expect(parseTerabyteSearch(html, ps5)).toEqual([{ link: 'https://www.terabyteshop.com.br/produto/1/console-playstation-5-slim', title: 'Console Playstation 5 Slim, Mídia Física, 1TB' }]);
    expect(parseTerabyteSearch('<h1>captcha</h1>', ps5)).toBeNull();
  });
  it('usa da KaBuM! apenas produtos disponíveis e monta o link exato do produto', () => {
    const items = [{ code: 989702, name: 'Console Sony PlayStation 5, SSD 825GB, Controle Sem Fio DualSense', friendlyName: 'console-sony-playstation-5-ssd-825gb', available: true }, { code: 2, name: 'Console Sony PlayStation 5 Slim 1TB', friendlyName: 'console-ps5-slim', available: false }, { code: 3, name: 'Controle DualSense PS5', friendlyName: 'controle-dualsense', available: true }];
    const html = `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { data: { catalogServer: { data: items } } } } })}</script>`;
    expect(parseKabumSearch(html, ps5)).toEqual([{ link: 'https://www.kabum.com.br/produto/989702/console-sony-playstation-5-ssd-825gb', title: 'Console Sony PlayStation 5, SSD 825GB, Controle Sem Fio DualSense' }]);
  });
  it('não aceita kit de upgrade ou placa-mãe como kit de memória', () => {
    const ram = 'Kit Memória RAM DDR3 Dual Channel (2x4GB ou 2x8GB)';
    for (const title of ['Pichau Kit, Intel Core i3-3220, H61 DDR3', 'Kit Upgrade Intel Core i5 3.20GHz H61 8GB DDR3 Cooler', 'Kit Pl Mãe H81-10/100 + Proc. i3 4 130 + Memoria 8 Gb Ddr3 + Cooler']) expect(matchesProduct(ram, title), title).toBe(false);
  });
});
describe('Preços por loja', () => {
  it('mostra uma loja por linha com seu menor preço, da mais barata para a mais cara', () => {
    expect(cheapestPerStore([{ store: 'Pichau', price: 5599.99 }, { store: 'KaBuM!', price: 4599 }, { store: 'KaBuM!', price: 4461.03 }]).map(o => [o.store, o.price])).toEqual([['KaBuM!', 4461.03], ['Pichau', 5599.99]]);
  });
  it('o melhor preço de cada verificação é o menor entre as lojas daquele momento', () => {
    const history = [{ price: 100, recorded_at: '2026-12-11T15:00:00Z', store: 'KaBuM!' }, { price: 120, recorded_at: '2026-12-12T15:00:00Z', store: 'KaBuM!' }, { price: 110, recorded_at: '2026-12-12T15:00:00Z', store: 'Pichau' }];
    expect(bestHistory(history).map(p => [p.price, p.store])).toEqual([[100, 'KaBuM!'], [110, 'Pichau']]);
  });
  it('compara uma oferta por loja e até quatro vendedores por marketplace, do menor preço ao maior', () => {
    const offers = [{ store: 'KaBuM!', price: 300 }, { store: 'KaBuM!', price: 290 }, ...[250, 260, 270, 280, 285].map(price => ({ store: 'Shopee', price })), { store: 'Amazon BR', price: 255 }];
    expect(comparisonOffers(offers).map(o => [o.store, o.price])).toEqual([['Shopee', 250], ['Amazon BR', 255], ['Shopee', 260], ['Shopee', 270], ['Shopee', 280], ['KaBuM!', 290]]);
  });
  it('recusa usados, recondicionados, vitrine, mineração e sem caixa em qualquer loja', () => {
    for (const title of ['Placa de Vídeo RTX 3060 12GB Usada', 'Placa de Vídeo RTX 3060 seminova', 'RTX 3060 12GB Recondicionado', 'RTX 3060 Refurbished', 'RTX 3060 Open Box', 'RTX 3060 de vitrine', 'RTX 3060 mostruário', 'RTX 3060 99% novo', 'RTX 3060 second hand', 'RTX 3060 pre-owned', 'RTX 3060 minerada', 'RTX 3060 de mineração', 'RTX 3060 sem caixa', 'RTX 3060 no box']) expect(isValidProductTitle(title, 'Placas de Vídeo', 'RTX 3060'), title).toBe(false);
    expect(isValidProductTitle('Placa de Vídeo Galax GeForce RTX 3060 12GB', 'Placas de Vídeo', 'RTX 3060')).toBe(true);
    expect(isValidProductTitle('Duna - Livro usado', 'Livros', 'Duna')).toBe(false);
  });
});
