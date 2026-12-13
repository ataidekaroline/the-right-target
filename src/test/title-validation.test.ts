import { describe, expect, it } from 'vitest';
import { isValidProductTitle, passesPriceFloor } from '@/lib/monitor';

const ok = (title: string, category: string, name: string) => expect(isValidProductTitle(title, category, name), title).toBe(true);
const no = (title: string, category: string, name: string) => expect(isValidProductTitle(title, category, name), title).toBe(false);
describe('Piso mínimo de preço', () => {
  it('descarta preço abaixo de 35% da meta e aceita a partir dele', () => {
    expect(passesPriceFloor(349.99, 1000)).toBe(false); expect(passesPriceFloor(350, 1000)).toBe(true); expect(passesPriceFloor(900, 1000)).toBe(true);
  });
});
describe('Palavras-chave negativas por categoria', () => {
  it('bloqueia estado e embalagem em qualquer categoria', () => {
    for (const title of ['Caixa vazia RTX 3060', 'Placa de Vídeo RTX 3060 com defeito', 'RTX 3060 no estado, retirada de peças']) no(title, 'Placas de Vídeo', 'NVIDIA GeForce RTX 3060');
  });
  it('placas de vídeo: recusa peças e computadores, aceita a placa com dois fans', () => {
    const name = 'NVIDIA GeForce RTX 3060 (8GB ou 12GB GDDR6)';
    for (const title of ['Backplate para RTX 3060', 'Cooler Fan para Placa de Vídeo RTX 3060', 'PC Completo Ryzen 5 RTX 3060', 'Notebook Gamer RTX 3060', 'Cabo Riser para placa de vídeo']) no(title, 'Placas de Vídeo', name);
    ok('Placa de Vídeo Husky Alpha RTX 3060 12GB Dual Fan', 'Placas de Vídeo', name);
  });
  it('memória DDR3 1333: exige DDR3 e 1333 e recusa dissipador, notebook, servidor e outras frequências', () => {
    const name = 'Memória RAM DDR3 1333MHz (4GB ou 8GB - Pente Único ou Kit)';
    for (const title of ['Kit 4 Dissipadores de Calor para Memória RAM DDR3 1333', 'Memória 8GB DDR3 1333MHz SO-DIMM', 'Memória 8GB DDR3 1333MHz ECC Servidor', 'Memória 8GB DDR4 1333MHz', 'Memória 8GB DDR3 1600MHz', 'Memória RAM 8GB DDR3 1333MHz 1600 MHz', 'Memória RAM 8GB DDR3']) no(title, 'Armazenamento & RAM', name);
    ok('Memória RAM Kingston 8GB DDR3 1333MHz com Dissipador', 'Armazenamento & RAM', name);
  });
  it('SSD: recusa capacidades menores, externos e gavetas', () => {
    const name = 'SSD 1TB / 960GB (Kingston, MSI, XPG ou SanDisk)';
    for (const title of ['SSD Kingston A400 480GB', 'SSD Externo SanDisk 1TB Portátil', 'Case Gaveta para SSD NVMe 1TB', 'Dissipador para SSD M.2']) no(title, 'Armazenamento & RAM', name);
    ok('SSD Kingston NV3 1TB M.2 NVMe', 'Armazenamento & RAM', name);
  });
  it('controles e headsets: recusa acessórios, aceita o produto que vem com eles', () => {
    for (const title of ['Capa de silicone para Controle 8BitDo Ultimate 2', 'Dock carregador Controle 8BitDo', 'Grip para controle']) no(title, 'Controles & Periféricos', 'Controle Sem Fio 8BitDo Ultimate 2');
    ok('Controle 8BitDo Ultimate 2 Wireless com Dock de Carregamento', 'Controles & Periféricos', 'Controle Sem Fio 8BitDo Ultimate 2');
    no('Earpad Almofada para Headset Redragon', 'Controles & Periféricos', 'Headset Sem Fio Redragon Mira 7.1 (H868)');
    ok('Headset Gamer Redragon Mira H868 Sem Fio com Microfone', 'Controles & Periféricos', 'Headset Sem Fio Redragon Mira 7.1 (H868)');
  });
  it('monitores: recusa suporte e peças, aceita monitor com base ajustável', () => {
    const name = 'Monitor Gamer AOC Agon 34" QuadHD Ultrawide Curvo 180Hz 0.5ms (U34G4C)';
    for (const title of ['Suporte Braço Articulado para Monitor 34', 'Fonte para Monitor AOC', 'Monitor AOC U34G4C tela quebrada']) no(title, 'Monitores', name);
    ok('Monitor Gamer AOC Agon U34G4C 34 Pol com Base Ajustável e Cabo HDMI', 'Monitores', name);
  });
  it('console: recusa controle, jogo e acessórios avulsos, aceita o console que traz controle e jogos', () => {
    const name = 'PlayStation 5 (825GB ou 1TB - Padrão ou Slim com Controle DualSense)';
    for (const title of ['Jogo God of War PS5', 'Headset Pulse 3D PS5', 'Console PlayStation Portal', 'Base Vertical para Console PS5', 'Faceplate tampa PS5']) no(title, 'Console', name);
    ok('Console Sony Playstation 5 SSD 825GB Controle Sem Fio Dualsense 2 Jogos Digitais', 'Console', name);
  });
});
