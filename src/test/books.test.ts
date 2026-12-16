import { describe, expect, it } from 'vitest';
import { extractJsonOffer } from '@/lib/prices.server';
import { STORES, isProductUrl, isValidProductTitle, matchesProduct, passesPriceFloor, storeForUrl } from '@/lib/monitor';

const name = 'Box Harry Potter Capa Dura';
describe('Livrarias e editoras confiáveis', () => {
  it('reconhece as sete livrarias pelo domínio e recusa páginas de coleção', () => {
    const links: [string, string][] = [['https://www.leitura.com.br/box-harry-potter-capa-dura-123456', 'Livraria Leitura'], ['https://www.travessa.com.br/box-harry-potter/artigo/abc-123', 'Livraria da Travessa'], ['https://www.martinsfontespaulista.com.br/box-harry-potter-1012345/p', 'Martins Fontes Paulista'], ['https://www.livrariadavila.com.br/box-harry-potter-capa-dura/p', 'Livraria da Vila'], ['https://panini.com.br/batman-omnibus-vol-1', 'Panini'], ['https://www.harpercollins.com.br/products/o-hobbit-capa-dura', 'HarperCollins'], ['https://www.estantevirtual.com.br/livro/box-harry-potter-ABC-1234', 'Estante Virtual'], ['https://www.companhiadasletras.com.br/9788556510952-wild-cards--ases-nas-alturas-1975/p', 'Companhia das Letras']];
    for (const [url, store] of links) { expect(storeForUrl(url), url).toBe(store); expect(isProductUrl(url), url).toBe(true); }
    expect(isProductUrl('https://www.harpercollins.com.br/collections/tolkien')).toBe(false);
    expect(storeForUrl('https://www.leitura.com.br.evil.com/box-harry-potter')).toBeNull();
  });
  it('usa uma única lista de lojas para todas as categorias, com LG, Fortrek, Aleph e DarkSide', () => {
    for (const store of ['KaBuM!', 'Amazon BR', 'Livraria Leitura', 'Companhia das Letras', 'LG Brasil', 'Fortrek', 'Editora Aleph', 'DarkSide Books']) expect(STORES).toContain(store);
    const links: [string, string][] = [['https://www.lg.com/br/monitores/monitores-ultrawide/34wp65c-b/', 'LG Brasil'], ['https://loja.fortrek.com.br/mouse-gamer-fortrek-black-hawk-rgb', 'Fortrek'], ['https://www.aleph.com.br/duna-edicao-capa-dura/p', 'Editora Aleph'], ['https://www.darksidebooks.com.br/dracula-first-edition/p', 'DarkSide Books']];
    for (const [url, store] of links) { expect(storeForUrl(url), url).toBe(store); expect(isProductUrl(url), url).toBe(true); }
    expect(isProductUrl('https://www.lg.com/us/monitors/34wp65c-b/')).toBe(false); expect(isProductUrl('https://www.lg.com/br/monitores/')).toBe(false);
  });
  it('recusa eBook e audiolivro de um livro físico', () => {
    for (const title of ['Harry Potter eBook Kindle', 'Harry Potter - E-book', 'Harry Potter (Audiolivro)', 'Harry Potter Audiobook Audible']) expect(isValidProductTitle(title, 'Livros', name), title).toBe(false);
  });
});
describe('Validação de livros e HQs', () => {
  it('recusa brindes, papelaria, resumos e capas protetoras', () => {
    for (const title of ['Marca-página Harry Potter', 'Marcador de Página Magnético Harry Potter', 'Ecobag Harry Potter', 'Caneca Harry Potter 300ml', 'Camiseta Harry Potter Grifinória', 'Pôster Harry Potter', 'Adesivo Harry Potter', 'Botton Harry Potter', 'Chaveiro Harry Potter', 'Caderno Harry Potter 10 matérias', 'Agenda Harry Potter 2027', 'Fichário Harry Potter', 'Resumo do livro Harry Potter', 'Fichamento Harry Potter', 'Harry Potter: guia de estudo não oficial', 'Capa protetora para box Harry Potter', 'Sleeve para livro Harry Potter', 'Saquinho plástico para HQ 100 unidades']) expect(isValidProductTitle(title, 'Livros', name), title).toBe(false);
  });
  it('aceita box, edição de colecionador, capa dura, omnibus, HQ, mangá, volume e kit', () => {
    for (const title of ['Box Harry Potter - Capa Dura - 7 Volumes', 'Harry Potter Edição de Colecionador Capa Dura', 'Kit Harry Potter 7 livros', 'Livro Harry Potter com marcador de página e pôster']) expect(isValidProductTitle(title, 'Livros', name), title).toBe(true);
    for (const title of ['Batman Omnibus Vol. 1 Capa Dura', 'HQ Batman Ano Um', 'Mangá Batman Volume 2']) expect(isValidProductTitle(title, 'Livros', 'Batman'), title).toBe(true);
    expect(isValidProductTitle('Manual do Mundo: O Caderno de Experiências', 'Livros', 'Manual do Mundo O Caderno de Experiências')).toBe(true);
  });
  it('não confunde a encadernação "capa dura" com capa vendida como acessório', () => {
    expect(matchesProduct('Batman Ano Um', 'Batman: Ano Um - Capa Dura')).toBe(true);
    expect(matchesProduct('Controle 8BitDo Ultimate 2', 'Capa de silicone para Controle 8BitDo Ultimate 2')).toBe(false);
  });
  it('aceita o número do volume escrito como "Vol. 2" e nunca outro volume', () => {
    const book = 'Wild Cards 2. Ases nas Alturas';
    expect(matchesProduct(book, 'Wild cards 2: ases nas alturas - Leya')).toBe(true);
    expect(matchesProduct(book, 'Wild Cards Vol 2 - Ases Nas Alturas - George R R Martin')).toBe(true);
    expect(matchesProduct(book, 'Wild Cards Vol 3 - Ases Nas Alturas')).toBe(false);
  });
  it('lê o link cadastrado de qualquer loja mesmo quando o título da página difere do nome', () => {
    const url = 'https://www.companhiadasletras.com.br/9788556510952-wild-cards--ases-nas-alturas-1975/p';
    const page = `<script type="application/ld+json">${JSON.stringify({ '@type': 'Product', name: 'Wild Cards: Ases nas alturas', offers: { '@type': 'Offer', availability: 'https://schema.org/InStock', price: 107.9, priceCurrency: 'BRL', url } })}</script>`;
    expect(extractJsonOffer(page, 'Wild Cards 2. Ases nas Alturas', url)).toBeNull();
    expect(extractJsonOffer(page, 'Wild Cards 2. Ases nas Alturas', url, true)?.price).toBe(107.9);
  });
  it('mantém o piso de 35% da meta para livros', () => {
    expect(passesPriceFloor(19.9, 300)).toBe(false); expect(passesPriceFloor(105, 300)).toBe(true);
  });
});
