import { HarnessProject } from '../../types/harness';
import { buildSample, stripe } from './build';

export function createMotoSampleProject(id = 'proj-moto-sample'): HarnessProject {
  return buildSample({
    id,
    name: 'Exemplo: moto 400 cc, carga e painel',
    vehicleType: 'moto',
    bomPrices: { wire_0_75: 4.2, wire_1_5: 5.8, connector_unit: 26 },
    favoriteColors: [
      { name: 'Amarelo Estator', hex: '#facc15' },
      { name: 'Verde Limão Garagem', hex: '#84cc16' },
    ],
    branches: [
      { id: 'br-carga', name: 'Ramo 1: carga', lengthMm: 720, sleeving: 'dr25' },
      { id: 'br-central', name: 'Ramo 2: tronco central', lengthMm: 950, sleeving: 'dr25' },
      { id: 'br-guidao', name: 'Ramo 3: guidão', lengthMm: 620, sleeving: 'braided' },
    ],
    nodes: [
      { template: 'moto_stator', code: 'EST1', name: 'Estator trifásico (320 W)', x: 40, y: 60 },
      { template: 'moto_rectifier', code: 'RET1', x: 340, y: 60 },
      { template: 'fuse_inline', code: 'FUS1', name: 'Fusível principal', x: 640, y: 60 },
      { template: 'battery_12v', code: 'BAT1', x: 940, y: 60 },
      { template: 'moto_cdi', code: 'CDI1', x: 40, y: 320 },
      { template: 'splice_1_4', code: 'SP1', name: 'Emenda de terra', x: 340, y: 320 },
      { template: 'fusebox_6', code: 'FB1', x: 640, y: 240 },
      { template: 'moto_dash', code: 'PNL1', x: 940, y: 240 },
    ],
    wires: [
      { from: 'EST1:U', to: 'RET1:AC1', branch: 'br-carga', label: 'FASE-U', gaugeMm2: 6, expectedCurrentA: 19 },
      { from: 'EST1:V', to: 'RET1:AC2', branch: 'br-carga', label: 'FASE-V', gaugeMm2: 6, expectedCurrentA: 19, ...stripe('Preto', 'BK') },
      { from: 'EST1:W', to: 'RET1:AC3', branch: 'br-carga', label: 'FASE-W', gaugeMm2: 6, expectedCurrentA: 19, ...stripe('Branco', 'WH') },
      { from: 'RET1:DC+', to: 'FUS1:IN', branch: 'br-carga', label: 'CARGA-POS', gaugeMm2: 6, expectedCurrentA: 23 },
      { from: 'FUS1:OUT', to: 'BAT1:+', branch: 'br-carga', label: 'CARGA-BAT', gaugeMm2: 6, expectedCurrentA: 23, lengthMm: 200 },
      { from: 'RET1:DC-', to: 'BAT1:-', branch: 'br-carga', label: 'CARGA-NEG', gaugeMm2: 6, expectedCurrentA: 23 },
      { from: 'BAT1:+', to: 'FB1:BUS', branch: 'br-central', label: 'BAT-FUSIVEIS', gaugeMm2: 4, expectedCurrentA: 11, lengthMm: 200 },
      { from: 'BAT1:-', to: 'SP1:IN', branch: 'br-central', label: 'TERRA-GERAL', gaugeMm2: 4, expectedCurrentA: 11 },
      { from: 'EST1:P+', to: 'CDI1:3', branch: 'br-central', label: 'PICKUP-POS', twistedPairGroup: 'PICKUP', expectedCurrentA: 0.2, ...stripe('Amarelo', 'YL') },
      { from: 'EST1:P-', to: 'CDI1:4', branch: 'br-central', label: 'PICKUP-NEG', twistedPairGroup: 'PICKUP', expectedCurrentA: 0.2, gaugeMm2: 0.75, ...stripe('Branco', 'WH') },
      { from: 'FB1:F2', to: 'CDI1:1', branch: 'br-central', label: 'CDI-12V', expectedCurrentA: 8 },
      { from: 'SP1:D1', to: 'CDI1:2', branch: 'br-central', label: 'CDI-TERRA', expectedCurrentA: 8, ...stripe('Verde', 'GN') },
      { from: 'FB1:F4', to: 'PNL1:1', branch: 'br-guidao', label: 'PAINEL-12V', gaugeMm2: 0.75, expectedCurrentA: 2.5, ...stripe('Preto', 'BK') },
      { from: 'SP1:D2', to: 'PNL1:2', branch: 'br-guidao', label: 'PAINEL-TERRA', gaugeMm2: 0.75, expectedCurrentA: 2.5, ...stripe('Branco', 'WH') },
      { from: 'CDI1:6', to: 'PNL1:3', branch: 'br-guidao', label: 'PAINEL-RPM', gaugeMm2: 0.75, expectedCurrentA: 0.1, lengthMm: 980 },
    ],
  });
}
