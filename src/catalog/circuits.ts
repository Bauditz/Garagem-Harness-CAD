import { CircuitType } from '../types/harness';
import { TemplatePin, pin } from './templates/types';

/** Circuito pronto: peças e ligações de um uso comum. O app calcula fusível e bitolas ao inserir. */
export interface ReadyCircuit {
  id: string;
  name: string;
  description: string;
  /** Aviso que a pessoa lê antes de inserir. */
  note?: string;
  /** Carga total em watts, que a pessoa pode trocar. */
  loadW: number;
  loadHelp: string;
  lengthMm: number;
  /** Posições relativas. Bateria e ponto de terra já existentes são reaproveitados. */
  parts: Array<{ key: string; template: string; name?: string; pins?: TemplatePin[]; x: number; y: number }>;
  /** `share` é a parte da corrente total que passa no fio. `amps` vale para fios de comando. */
  wires: Array<{ from: string; to: string; label: string; role: CircuitType; share?: number; amps?: number }>;
}

const COIL_A = 0.3;
const BATTERY = { key: 'bat', template: 'battery_12v', x: 0, y: 0 };
const FUSE = { key: 'fus', template: 'fuse_inline', x: 300, y: 0 };
const RELAY = { key: 'rly', template: 'relay_din_4', x: 600, y: 0 };
const GROUND = { key: 'gnd', template: 'ground_point', x: 900, y: 220 };

/** Bateria, fusível, relé comandado e uma carga: serve para farol, bomba e buzina. */
function relayCircuit(
  spec: Omit<ReadyCircuit, 'parts' | 'wires'> & {
    tag: string;
    load: { template: string; name: string };
    control: { template: string; name: string };
  }
): ReadyCircuit {
  const { tag, load, control, ...info } = spec;
  return {
    ...info,
    parts: [
      BATTERY,
      FUSE,
      RELAY,
      { key: 'load', ...load, x: 900, y: 0 },
      { key: 'ctl', ...control, x: 300, y: 220 },
      GROUND,
    ],
    wires: [
      { from: 'bat:+', to: 'fus:IN', label: `${tag}-BATERIA`, role: 'power', share: 1 },
      { from: 'fus:OUT', to: 'spl:IN', label: `${tag}-FUSIVEL`, role: 'power', share: 1 },
      { from: 'spl:D1', to: 'rly:30', label: `${tag}-RELE`, role: 'power', share: 1 },
      { from: 'spl:D2', to: 'ctl:1', label: `${tag}-BOTAO`, role: 'power', amps: COIL_A },
      { from: 'ctl:2', to: 'rly:86', label: `${tag}-COMANDO`, role: 'signal', amps: COIL_A },
      { from: 'rly:85', to: 'gnd:GND', label: `${tag}-TERRA-RELE`, role: 'ground', amps: COIL_A },
      { from: 'rly:87', to: 'load:+', label: `${tag}-CARGA`, role: 'power', share: 1 },
      { from: 'load:-', to: 'gnd:GND', label: `${tag}-TERRA`, role: 'ground', share: 1 },
      { from: 'bat:-', to: 'gnd:GND', label: `${tag}-TERRA-BATERIA`, role: 'ground', share: 1 },
    ],
  };
}

const withSplice = (c: ReadyCircuit): ReadyCircuit => ({
  ...c,
  parts: [...c.parts, { key: 'spl', template: 'splice_1_4', name: 'Emenda depois do fusível', x: 0, y: 220 }],
});

export const READY_CIRCUITS: readonly ReadyCircuit[] = [
  withSplice(
    relayCircuit({
      id: 'lamp',
      name: 'Farol auxiliar com relé',
      description: 'O botão comanda o relé, e o relé alimenta o farol direto da bateria.',
      loadW: 55,
      loadHelp: 'Some a potência dos faróis. Um par de 55 W dá 110 W.',
      lengthMm: 1500,
      tag: 'FAROL',
      load: { template: 'lamp', name: 'Farol auxiliar' },
      control: { template: 'switch_onoff', name: 'Botão do farol' },
    })
  ),
  withSplice(
    relayCircuit({
      id: 'pump',
      name: 'Bomba de combustível com fusível',
      description: 'A bomba tem relé e fusível só dela.',
      note: 'Com injeção eletrônica, o relé da bomba é comandado pela ECU, que desliga a bomba se o motor apagar. Troque o botão pela saída da ECU. Motor puxa mais corrente na partida: confira o fusível indicado pelo fabricante da bomba.',
      loadW: 100,
      loadHelp: 'Use a corrente do manual da bomba: watts = ampères × 13,8.',
      lengthMm: 2500,
      tag: 'BOMBA',
      load: { template: 'pump_motor', name: 'Bomba de combustível' },
      control: { template: 'switch_onoff', name: 'Comando da bomba' },
    })
  ),
  withSplice(
    relayCircuit({
      id: 'horn',
      name: 'Buzina com relé',
      description: 'O botão só comanda o relé, então dura mais e a buzina toca mais forte.',
      loadW: 80,
      loadHelp: 'O valor está gravado na buzina ou no manual. Some as duas, se for um par.',
      lengthMm: 1500,
      tag: 'BUZINA',
      load: { template: 'horn', name: 'Buzina' },
      control: { template: 'button_push', name: 'Botão da buzina' },
    })
  ),
  {
    id: 'turn',
    name: 'Setas',
    description: 'Relé de seta, chave de três posições e quatro lâmpadas.',
    note: 'Com lâmpadas de LED, use um relé de seta próprio para LED. O comum pisca rápido demais.',
    loadW: 42,
    loadHelp: 'Potência das duas lâmpadas de um lado. Duas de 21 W dão 42 W.',
    lengthMm: 1500,
    parts: [
      BATTERY,
      FUSE,
      { key: 'fla', template: 'relay_flasher', x: 600, y: 0 },
      { key: 'ctl', template: 'turn_switch', x: 900, y: 0 },
      GROUND,
      { key: 'sl', template: 'splice_1_4', name: 'Emenda das setas esquerdas', x: 0, y: 420 },
      { key: 'sr', template: 'splice_1_4', name: 'Emenda das setas direitas', x: 0, y: 620 },
      { key: 'l1', template: 'lamp', name: 'Seta dianteira esquerda', x: 300, y: 420 },
      { key: 'l2', template: 'lamp', name: 'Seta traseira esquerda', x: 600, y: 420 },
      { key: 'r1', template: 'lamp', name: 'Seta dianteira direita', x: 300, y: 620 },
      { key: 'r2', template: 'lamp', name: 'Seta traseira direita', x: 600, y: 620 },
    ],
    wires: [
      { from: 'bat:+', to: 'fus:IN', label: 'SETA-BATERIA', role: 'power', share: 1 },
      { from: 'fus:OUT', to: 'fla:49', label: 'SETA-FUSIVEL', role: 'power', share: 1 },
      { from: 'fla:49a', to: 'ctl:C', label: 'SETA-PISCA', role: 'signal', share: 1 },
      { from: 'fla:31', to: 'gnd:GND', label: 'SETA-TERRA-RELE', role: 'ground', amps: 0.1 },
      { from: 'ctl:E', to: 'sl:IN', label: 'SETA-ESQ', role: 'signal', share: 1 },
      { from: 'ctl:D', to: 'sr:IN', label: 'SETA-DIR', role: 'signal', share: 1 },
      { from: 'sl:D1', to: 'l1:+', label: 'SETA-ESQ-DIANT', role: 'signal', share: 0.5 },
      { from: 'sl:D2', to: 'l2:+', label: 'SETA-ESQ-TRAS', role: 'signal', share: 0.5 },
      { from: 'sr:D1', to: 'r1:+', label: 'SETA-DIR-DIANT', role: 'signal', share: 0.5 },
      { from: 'sr:D2', to: 'r2:+', label: 'SETA-DIR-TRAS', role: 'signal', share: 0.5 },
      ...(['l1', 'l2', 'r1', 'r2'] as const).map((key, i) => ({
        from: `${key}:-`,
        to: 'gnd:GND',
        label: `SETA-TERRA-${i + 1}`,
        role: 'ground' as const,
        share: 0.5,
      })),
      { from: 'bat:-', to: 'gnd:GND', label: 'SETA-TERRA-BATERIA', role: 'ground', share: 1 },
    ],
  },
  {
    id: 'starter',
    name: 'Comando da partida',
    description: 'Botão de partida e interruptor de neutro ou embreagem comandando o relé de partida.',
    note: 'Os dois cabos grossos, da bateria ao relé e do relé ao motor de partida, ficam fora do chicote. Use os cabos do modelo da moto ou do carro: a corrente passa de 100 A e este app não os dimensiona.',
    loadW: 55,
    loadHelp: 'Consumo da bobina do relé de partida, não do motor. Costuma ficar perto de 4 A.',
    lengthMm: 1200,
    parts: [
      BATTERY,
      FUSE,
      { key: 'ctl', template: 'button_push', name: 'Botão de partida', x: 600, y: 0 },
      { key: 'rp', template: 'relay_starter', x: 900, y: 0 },
      {
        key: 'neu',
        template: 'switch_onoff',
        name: 'Interruptor de neutro ou embreagem',
        pins: [pin('1', 'Vem do relé', 'ground'), pin('2', 'Vai ao terra', 'ground')],
        x: 600,
        y: 220,
      },
      GROUND,
    ],
    wires: [
      { from: 'bat:+', to: 'fus:IN', label: 'PARTIDA-BATERIA', role: 'power', share: 1 },
      { from: 'fus:OUT', to: 'ctl:1', label: 'PARTIDA-FUSIVEL', role: 'power', share: 1 },
      { from: 'ctl:2', to: 'rp:86', label: 'PARTIDA-BOTAO', role: 'signal', share: 1 },
      { from: 'rp:85', to: 'neu:1', label: 'PARTIDA-NEUTRO', role: 'ground', share: 1 },
      { from: 'neu:2', to: 'gnd:GND', label: 'PARTIDA-TERRA', role: 'ground', share: 1 },
      { from: 'bat:-', to: 'gnd:GND', label: 'PARTIDA-TERRA-BATERIA', role: 'ground', share: 1 },
    ],
  },
];
