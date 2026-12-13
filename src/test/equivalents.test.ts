import { describe, expect, it } from 'vitest';
import { applyVerdicts, type Listing } from '@/lib/monitor';
import { nameFromSlug, searchTermFor, titleFromPage } from '@/lib/equivalents.server';

const listings: Listing[] = [
  { title: 'Placa RTX 5060 8GB Asus', store: 'KaBuM!', url: 'https://www.kabum.com.br/produto/1/a', price: 3799.99, payment_condition: 'À vista no Pix' },
  { title: 'Placa RTX 5060 8GB MSI', store: 'Mercado Livre', url: 'https://www.mercadolivre.com.br/a/p/MLB1', price: null, payment_condition: null },
  { title: 'Placa RTX 5060 Ti 16GB', store: 'Pichau', url: 'https://www.pichau.com.br/rtx-5060-ti', price: 3100, payment_condition: 'À vista no Pix' },
  { title: 'Placa RTX 5060 8GB Gigabyte', store: 'Pichau', url: 'https://www.pichau.com.br/rtx-5060', price: 3459.99, payment_condition: 'À vista no Pix' },
  { title: 'Cabo para RTX', store: 'Shopee', url: 'https://shopee.com.br/cabo-i.1.2', price: 30, payment_condition: null },
];
describe('Anúncios equivalentes', () => {
  it('lista primeiro o mesmo produto pelo menor preço confirmado e deixa sem preço por último', () => {
    const result = applyVerdicts(listings, [{ id: 0, verdict: 'equivalente', reason: 'a' }, { id: 1, verdict: 'equivalente', reason: 'b' }, { id: 2, verdict: 'variante', reason: 'Ti' }, { id: 3, verdict: 'equivalente', reason: 'c' }, { id: 4, verdict: 'diferente', reason: 'cabo' }]);
    expect(result.map(m => [m.store, m.price, m.verdict])).toEqual([['Pichau', 3459.99, 'equivalente'], ['KaBuM!', 3799.99, 'equivalente'], ['Mercado Livre', null, 'equivalente'], ['Pichau', 3100, 'variante']]);
  });
  it('ignora anúncios que o modelo inventou ou repetiu e nunca altera link ou preço', () => {
    const result = applyVerdicts(listings, [{ id: 9, verdict: 'equivalente', reason: 'x' }, { id: -1, verdict: 'equivalente', reason: 'x' }, { id: 0.5, verdict: 'equivalente', reason: 'x' }, { id: 0, verdict: 'equivalente', reason: 'ok' }, { id: 0, verdict: 'variante', reason: 'de novo' }]);
    expect(result).toEqual([{ ...listings[0], verdict: 'equivalente', reason: 'ok' }]);
  });
  it('lê o nome do produto pelo título da página, mas não por telas de login', () => {
    expect(titleFromPage('<title>Headset Gamer Redragon Mira H868 | KaBuM!</title>')).toBe('Headset Gamer Redragon Mira H868');
    expect(titleFromPage('<title>Login Necessário</title>')).toBeNull();
  });
  it('usa o texto do link quando a página não pode ser lida', () => {
    expect(nameFromSlug('https://www.kabum.com.br/produto/123/placa-de-video-rtx-5060-asus')).toBe('placa de video rtx 5060 asus');
    expect(nameFromSlug('https://pt.aliexpress.com/item/1005001.html')).toBeNull();
  });
  it('pesquisa só o trecho inicial de títulos longos', () => {
    expect(searchTermFor('Placa de Vídeo RTX 5060 Asus Dual, 8GB, GDDR7, DLSS 4 - DUAL-RTX5060-O8G')).toBe('Placa de Vídeo RTX 5060 Asus Dual');
  });
});
