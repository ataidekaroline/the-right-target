import { describe, expect, it } from 'vitest';
import { alertPayload, matchesProduct, searchVariants, shouldAlert } from '@/lib/monitor';

describe('Alerta de preço', () => {
  const product = (current_price: number | null, last_alert_price: number | null = null) => ({ current_price, target_price: 1900, last_alert_price });
  it('avisa quando o preço chega à meta e ainda não houve aviso', () => { expect(shouldAlert(product(1900))).toBe(true); expect(shouldAlert(product(1799.9))).toBe(true); });
  it('não avisa acima da meta nem sem preço', () => { expect(shouldAlert(product(1900.01))).toBe(false); expect(shouldAlert(product(null))).toBe(false); expect(shouldAlert(product(0))).toBe(false); });
  it('repete o aviso somente se o preço cair abaixo do último avisado', () => { expect(shouldAlert(product(1799.9, 1799.9))).toBe(false); expect(shouldAlert(product(1850, 1799.9))).toBe(false); expect(shouldAlert(product(1700, 1799.9))).toBe(true); });
  it('envia exatamente os campos combinados', () => {
    expect(Object.keys(alertPayload({ name: 'Produto', current_price: 1799.9, target_price: 1900, original_price: 2117.5, best_store: 'KaBuM!', payment_condition: 'Pix', product_url: 'https://www.kabum.com.br/produto/1/a', is_urgent: true }))).toEqual(['name', 'current_price', 'target_price', 'original_price', 'best_store', 'payment_condition', 'product_url', 'is_urgent']);
  });
});
describe('Memória RAM DDR3 1333MHz', () => {
  const ram = 'Memória RAM DDR3 1333MHz (4GB ou 8GB - Pente Único ou Kit)';
  it('aceita pente único e kit de 4GB ou 8GB em 1333MHz ou PC3-10600', () => {
    for (const title of ['Memória RAM Kingston 8GB DDR3 1333MHz', 'Memória 4GB DDR3 1333 MHz Desktop', 'Memória RAM DDR3 8GB PC3-10600 UDIMM', 'Kit Memória RAM DDR3 16GB (2x8GB) 1333MHz com Dissipador']) expect(matchesProduct(ram, title), title).toBe(true);
  });
  it('recusa dissipador, notebook, outra frequência, outra geração e outra capacidade', () => {
    for (const title of ['Kit 4 Dissipadores de Calor para Memória RAM, Branca, ARGB 5V, 3 Pinos, Coolmoon, DDR3, DDR4, DDR5', 'Memória RAM Notebook 8GB DDR3 1333MHz SODIMM', 'Memória RAM 8GB DDR3 1333MHz SO-DIMM', 'Memória RAM 8GB DDR3 1600MHz', 'Memória RAM 8GB DDR4 1333MHz', 'Memória RAM 16GB DDR3 1333MHz', 'Memória RAM 2GB DDR3 1333MHz', 'Memória Ram 8GB Ddr3 1333mhz 10600r Servidores Hp, Ibm, Dell', '10pcs DDR3 4GB 8GB Memória Ram PC3 1333Mhz']) expect(matchesProduct(ram, title), title).toBe(false);
  });
  it('busca o nome simples e uma variação por capacidade', () => { expect(searchVariants(ram)).toEqual(['Memória RAM DDR3 1333MHz', 'Memória RAM DDR3 1333MHz 4GB', 'Memória RAM DDR3 1333MHz 8GB']); });
});
