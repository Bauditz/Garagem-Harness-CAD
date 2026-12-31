import { HarnessProject } from '../../types/harness';
import { buildSample } from './build';

const cylinders = [1, 2, 3, 4] as const;
/** Via do conector de 40 pinos usada por cada bico. */
const INJECTOR_PIN = { 1: '1', 2: '2', 3: '3', 4: '5' } as const;

/** Motor de 4 cilindros com centelha perdida: a instalação mais comum da Speeduino v0.4. */
export function createSpeeduinoSampleProject(id = 'proj-speeduino-sample'): HarnessProject {
  return buildSample({
    id,
    name: 'Exemplo: 4 cilindros com Speeduino v0.4',
    vehicleType: 'carro',
    bomPrices: {},
    favoriteColors: [],
    branches: [
      { id: 'br-power', name: 'Alimentação', lengthMm: 900, sleeving: 'braided' },
      { id: 'br-engine', name: 'Bicos e ignição', lengthMm: 1500, sleeving: 'dr25' },
      { id: 'br-sensors', name: 'Sensores', lengthMm: 1500, sleeving: 'dr25' },
      { id: 'br-pump', name: 'Bomba de combustível', lengthMm: 2500, sleeving: 'braided' },
    ],
    nodes: [
      { template: 'battery_12v', code: 'BAT1', x: 40, y: 60 },
      { template: 'fusebox_6', code: 'FB1', x: 340, y: 60 },
      { template: 'relay_din_4', code: 'RLY1', name: 'Relé principal', x: 640, y: 60 },
      { template: 'splice_1_4', code: 'SP1', name: 'Emenda de +12 V pós-relé', x: 940, y: 60, pins: splicePins(4) },
      { template: 'splice_1_4', code: 'SP2', name: 'Emenda de +12 V dos bicos', x: 1240, y: 60, pins: splicePins(4) },
      { template: 'ground_point', code: 'GND1', name: 'Terra no bloco do motor', x: 40, y: 220 },
      { template: 'switch_onoff', code: 'IGN1', name: 'Chave de ignição', x: 340, y: 340 },
      { template: 'relay_din_4', code: 'RLY2', name: 'Relé da bomba', x: 340, y: 500 },
      { template: 'pump_motor', code: 'BMB1', name: 'Bomba de combustível', x: 40, y: 500 },
      {
        template: 'ecu_speeduino_v04',
        code: 'ECU1',
        x: 760,
        y: 300,
        keep: ['12V', 'GND', '1', '2', '3', '5', '7', '9', '12', '13', '16', '19', '20', '22', '23', '25', '28', '34'],
      },
      ...cylinders.map((n) => ({ template: 'injector', code: `BI${n}`, name: `Bico ${n}`, x: 1540, y: 60 + (n - 1) * 130 })),
      { template: 'coil_smart', code: 'BOB1', x: 1240, y: 300 },
      { template: 'sensor_hall', code: 'ROT1', name: 'Sensor de rotação (Hall, 5 V)', x: 1240, y: 500 },
      { template: 'sensor_tps', code: 'TPS1', x: 1240, y: 660 },
      { template: 'sensor_temp', code: 'CLT1', name: 'Temperatura da água', x: 1540, y: 600 },
      { template: 'sensor_temp', code: 'IAT1', name: 'Temperatura do ar', x: 1540, y: 730 },
      { template: 'splice_1_4', code: 'SP3', name: 'Emenda do terra dos sensores', x: 1240, y: 820 },
    ],
    wires: [
      { from: 'BAT1:+', to: 'FB1:BUS', branch: 'br-power', label: 'BAT-FUSIVEIS', gaugeMm2: 4, expectedCurrentA: 16.6, lengthMm: 300 },
      { from: 'FB1:F2', to: 'RLY1:30', branch: 'br-power', label: 'RELE-ENTRADA', gaugeMm2: 2.5, expectedCurrentA: 10.3 },
      { from: 'FB1:F4', to: 'IGN1:1', branch: 'br-power', label: 'CHAVE-12V', gaugeMm2: 0.75, expectedCurrentA: 0.3 },
      { from: 'IGN1:2', to: 'RLY1:86', branch: 'br-power', label: 'POS-CHAVE', gaugeMm2: 0.75, expectedCurrentA: 0.3 },
      { from: 'RLY1:85', to: 'GND1:GND', branch: 'br-power', label: 'RELE-TERRA', gaugeMm2: 0.75, expectedCurrentA: 0.3 },
      { from: 'RLY1:87', to: 'SP1:IN', branch: 'br-power', label: 'RELE-SAIDA', gaugeMm2: 2.5, expectedCurrentA: 10.3 },
      { from: 'SP1:D1', to: 'ECU1:12V', branch: 'br-power', label: 'ECU-12V', gaugeMm2: 1.5, expectedCurrentA: 1 },
      { from: 'SP1:D2', to: 'SP2:IN', branch: 'br-engine', label: 'BICOS-12V', gaugeMm2: 1.5, expectedCurrentA: 4 },
      { from: 'SP1:D3', to: 'BOB1:+', branch: 'br-engine', label: 'BOBINA-12V', gaugeMm2: 1.5, expectedCurrentA: 5 },
      { from: 'SP1:D4', to: 'RLY2:86', branch: 'br-power', label: 'BOMBA-RELE-12V', gaugeMm2: 1.5, expectedCurrentA: 0.3 },
      { from: 'ECU1:GND', to: 'BAT1:-', branch: 'br-power', label: 'ECU-TERRA', gaugeMm2: 1.5, expectedCurrentA: 2.5 },
      { from: 'ECU1:9', to: 'BAT1:-', branch: 'br-power', label: 'ECU-TERRA-2', gaugeMm2: 1.5, expectedCurrentA: 2.5 },
      { from: 'BAT1:-', to: 'GND1:GND', branch: 'br-power', label: 'TERRA-MOTOR', gaugeMm2: 2.5, expectedCurrentA: 11.6 },
      { from: 'BOB1:-', to: 'GND1:GND', branch: 'br-engine', label: 'BOBINA-TERRA', gaugeMm2: 1.5, expectedCurrentA: 5 },
      { from: 'FB1:F3', to: 'RLY2:30', branch: 'br-power', label: 'BOMBA-ENTRADA', gaugeMm2: 1.5, expectedCurrentA: 6 },
      { from: 'RLY2:87', to: 'BMB1:+', branch: 'br-pump', label: 'BOMBA-12V', gaugeMm2: 1.5, expectedCurrentA: 6 },
      { from: 'BMB1:-', to: 'GND1:GND', branch: 'br-pump', label: 'BOMBA-TERRA', gaugeMm2: 1.5, expectedCurrentA: 6 },
      { from: 'RLY2:85', to: 'ECU1:16', branch: 'br-power', label: 'BOMBA-COMANDO', gaugeMm2: 0.5, expectedCurrentA: 0.3 },
      ...cylinders.flatMap((n) => [
        { from: `SP2:D${n}`, to: `BI${n}:+`, branch: 'br-engine', label: `BICO${n}-12V`, gaugeMm2: 1.5, expectedCurrentA: 1, lengthMm: 400 },
        { from: `ECU1:${INJECTOR_PIN[n]}`, to: `BI${n}:S`, branch: 'br-engine', label: `BICO${n}-SINAL`, gaugeMm2: 0.75, expectedCurrentA: 1 },
      ]),
      { from: 'ECU1:7', to: 'BOB1:S1', branch: 'br-engine', label: 'IGN-1-4', gaugeMm2: 0.5, expectedCurrentA: 0.05 },
      { from: 'ECU1:34', to: 'BOB1:S2', branch: 'br-engine', label: 'IGN-2-3', gaugeMm2: 0.5, expectedCurrentA: 0.05 },
      { from: 'ECU1:28', to: 'ROT1:+', branch: 'br-sensors', label: 'ROTACAO-5V', gaugeMm2: 0.5, expectedCurrentA: 0.05 },
      { from: 'ECU1:12', to: 'ROT1:G', branch: 'br-sensors', label: 'ROTACAO-TERRA', gaugeMm2: 0.5, expectedCurrentA: 0.05 },
      { from: 'ECU1:25', to: 'ROT1:S', branch: 'br-sensors', label: 'ROTACAO-SINAL', gaugeMm2: 0.5, expectedCurrentA: 0.05, shielded: true, shieldGround: 'from' },
      { from: 'ECU1:13', to: 'TPS1:+5V', branch: 'br-sensors', label: 'TPS-5V', gaugeMm2: 0.5, expectedCurrentA: 0.05 },
      { from: 'ECU1:22', to: 'TPS1:S', branch: 'br-sensors', label: 'TPS-SINAL', gaugeMm2: 0.5, expectedCurrentA: 0.05 },
      { from: 'ECU1:19', to: 'CLT1:S', branch: 'br-sensors', label: 'AGUA-SINAL', gaugeMm2: 0.5, expectedCurrentA: 0.05 },
      { from: 'ECU1:20', to: 'IAT1:S', branch: 'br-sensors', label: 'AR-SINAL', gaugeMm2: 0.5, expectedCurrentA: 0.05 },
      { from: 'ECU1:23', to: 'SP3:IN', branch: 'br-sensors', label: 'SENSORES-TERRA', gaugeMm2: 0.5, expectedCurrentA: 0.1 },
      { from: 'SP3:D1', to: 'TPS1:G', branch: 'br-sensors', label: 'TPS-TERRA', gaugeMm2: 0.5, expectedCurrentA: 0.05, lengthMm: 300 },
      { from: 'SP3:D2', to: 'CLT1:G', branch: 'br-sensors', label: 'AGUA-TERRA', gaugeMm2: 0.5, expectedCurrentA: 0.05, lengthMm: 300 },
      { from: 'SP3:D3', to: 'IAT1:G', branch: 'br-sensors', label: 'AR-TERRA', gaugeMm2: 0.5, expectedCurrentA: 0.05, lengthMm: 300 },
    ],
  });
}

function splicePins(outputs: number) {
  return [
    { number: 'IN', label: 'Entrada principal' },
    ...Array.from({ length: outputs }, (_, i) => ({ number: `D${i + 1}`, label: `Derivação ${i + 1}` })),
  ];
}
