import { HarnessProject } from '../../types/harness';
import { pin } from '../templates/types';
import { buildSample } from './build';

export function createCarSampleProject(id = 'proj-car-sample'): HarnessProject {
  return buildSample({
    id,
    name: 'Exemplo: carro com injeção FT450',
    vehicleType: 'carro',
    bomPrices: { wire_0_5: 4.5, wire_0_75: 5.2, wire_1_5: 7.4, wire_2_5: 10.5, wire_4_0: 15, sleeving_dr25: 42, sleeving_braided: 16, connector_unit: 38, splice_unit: 8 },
    favoriteColors: [
      { name: 'Azul FT Injetor', hex: '#2563eb' },
      { name: 'Cinza FT Ignição', hex: '#94a3b8' },
    ],
    branches: [
      { id: 'br-trunk', name: 'Tronco principal', lengthMm: 1450, sleeving: 'dr25' },
      { id: 'br-sensors', name: 'Ramo dos sensores e CAN', lengthMm: 880, sleeving: 'dr25' },
      { id: 'br-power', name: 'Ramo de potência', lengthMm: 1100, sleeving: 'braided' },
    ],
    nodes: [
      { template: 'battery_12v', code: 'BAT1', x: 40, y: 60 },
      { template: 'fusebox_6', code: 'FB1', x: 340, y: 60 },
      { template: 'relay_din_4', code: 'RLY1', name: 'Relé principal', x: 640, y: 60 },
      { template: 'splice_1_4', code: 'SP1', name: 'Emenda de +12 V', x: 940, y: 60 },
      { template: 'switch_onoff', code: 'IGN1', name: 'Chave de ignição', x: 340, y: 340 },
      { template: 'splice_1_4', code: 'SP2', name: 'Emenda de terra', x: 40, y: 200 },
      { template: 'ecu_fueltech_ft450', code: 'ECU1', x: 640, y: 280, keep: ['7', '12', '13', '14', '15', '16', '20'] },
      {
        template: 'housing_DTM04-3P',
        code: 'TPS1',
        name: 'Sensor TPS (borboleta)',
        x: 940,
        y: 280,
        pins: [pin('1', '+5 V', 'power'), pin('2', 'Terra do sensor', 'sensor_ground'), pin('3', 'Sinal', 'signal')],
      },
      {
        template: 'housing_DT04-4P',
        code: 'WB1',
        name: 'Sonda wideband (CAN)',
        x: 940,
        y: 460,
        pins: [pin('1', '+12 V', 'power'), pin('2', 'Terra', 'ground'), pin('3', 'CAN +', 'can'), pin('4', 'CAN −', 'can')],
      },
    ],
    wires: [
      { from: 'BAT1:+', to: 'FB1:BUS', branch: 'br-power', label: 'BAT-FUSIVEIS', gaugeMm2: 4, expectedCurrentA: 11.5, lengthMm: 300 },
      { from: 'FB1:F2', to: 'RLY1:30', branch: 'br-power', label: 'RELE-ENTRADA', gaugeMm2: 2.5, expectedCurrentA: 11 },
      { from: 'FB1:F4', to: 'IGN1:1', branch: 'br-power', label: 'CHAVE-12V', gaugeMm2: 0.75, expectedCurrentA: 0.3 },
      { from: 'IGN1:2', to: 'RLY1:86', branch: 'br-power', label: 'POS-CHAVE', expectedCurrentA: 0.3 },
      { from: 'RLY1:85', to: 'SP2:D1', branch: 'br-power', label: 'RELE-TERRA', gaugeMm2: 0.75, expectedCurrentA: 0.3 },
      { from: 'RLY1:87', to: 'SP1:IN', branch: 'br-power', label: 'RELE-SAIDA', gaugeMm2: 2.5, expectedCurrentA: 11 },
      { from: 'SP1:D1', to: 'ECU1:13', branch: 'br-trunk', label: 'ECU-12V', expectedCurrentA: 5 },
      { from: 'SP1:D2', to: 'WB1:1', branch: 'br-trunk', label: 'WB-12V', expectedCurrentA: 6 },
      { from: 'ECU1:7', to: 'BAT1:-', branch: 'br-trunk', label: 'ECU-TERRA-POT', expectedCurrentA: 5 },
      { from: 'ECU1:12', to: 'BAT1:-', branch: 'br-trunk', label: 'ECU-NEGATIVO', expectedCurrentA: 1, gaugeMm2: 0.75 },
      { from: 'WB1:2', to: 'SP2:D2', branch: 'br-trunk', label: 'WB-TERRA', expectedCurrentA: 6 },
      { from: 'BAT1:-', to: 'SP2:IN', branch: 'br-power', label: 'TERRA-GERAL', gaugeMm2: 2.5, expectedCurrentA: 6.3 },
      { from: 'ECU1:14', to: 'TPS1:1', branch: 'br-sensors', label: 'TPS-5V', gaugeMm2: 0.5, expectedCurrentA: 0.2, baseColor: '#f97316', baseColorName: 'Laranja (OG)' },
      { from: 'TPS1:2', to: 'BAT1:-', branch: 'br-sensors', label: 'TPS-TERRA', gaugeMm2: 0.5, expectedCurrentA: 0.2 },
      { from: 'ECU1:20', to: 'TPS1:3', branch: 'br-sensors', label: 'TPS-SINAL', gaugeMm2: 0.5, expectedCurrentA: 0.05 },
      { from: 'ECU1:16', to: 'WB1:3', branch: 'br-sensors', label: 'CAN-HIGH', gaugeMm2: 0.5, expectedCurrentA: 0.1, twistedPairGroup: 'CAN-A', baseColor: '#eab308', baseColorName: 'Amarelo (YL)' },
      { from: 'ECU1:15', to: 'WB1:4', branch: 'br-sensors', label: 'CAN-LOW', gaugeMm2: 0.5, expectedCurrentA: 0.1, twistedPairGroup: 'CAN-A', baseColor: '#22c55e', baseColorName: 'Verde (GN)' },
    ],
  });
}
