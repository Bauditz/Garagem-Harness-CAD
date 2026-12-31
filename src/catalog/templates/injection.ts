import { NodeTemplate, pin } from './types';

/**
 * Peças que toda injeção usa. Os pinos têm o nome da função, não um número: a ordem muda de
 * um fabricante para outro, e quem monta troca pelo número gravado na peça.
 */
const part = (spec: Omit<NodeTemplate, 'category' | 'kind' | 'connectorFamily' | 'partNumber'>): NodeTemplate => ({
  category: 'injecao',
  kind: 'device',
  connectorFamily: 'Conector da peça',
  partNumber: '',
  ...spec,
});

export const INJECTION_TEMPLATES: NodeTemplate[] = [
  part({
    templateId: 'injector',
    codePrefix: 'BI',
    name: 'Bico injetor',
    description: 'Recebe +12 V direto; a ECU fecha o terra para abrir. Não tem lado certo.',
    pins: [pin('+', '+12 V pós-relé', 'power'), pin('S', 'Vai à saída de bico da ECU', 'signal')],
  }),
  part({
    templateId: 'coil_smart',
    codePrefix: 'BOB',
    name: 'Bobina com ignitor, 2 canais',
    description: 'Bobina dupla de centelha perdida, com a eletrônica dentro. A ECU manda só o sinal.',
    pins: [
      pin('+', '+12 V pós-relé', 'ignition'),
      pin('-', 'Terra do motor', 'ground'),
      pin('S1', 'Sinal do canal 1', 'signal'),
      pin('S2', 'Sinal do canal 2', 'signal'),
    ],
  }),
  part({
    templateId: 'coil_smart_single',
    codePrefix: 'BOB',
    name: 'Bobina com ignitor, 1 canal',
    description: 'Uma por cilindro, com a eletrônica dentro. A ECU manda só o sinal.',
    pins: [pin('+', '+12 V pós-relé', 'ignition'), pin('-', 'Terra do motor', 'ground'), pin('S', 'Sinal da ECU', 'signal')],
  }),
  part({
    templateId: 'sensor_temp',
    codePrefix: 'TMP',
    name: 'Sensor de temperatura (água ou ar)',
    description: 'Dois fios, sem lado certo: um no sinal e outro no terra dos sensores.',
    pins: [pin('S', 'Sinal', 'signal'), pin('G', 'Terra dos sensores', 'sensor_ground')],
  }),
  part({
    templateId: 'sensor_tps',
    codePrefix: 'TPS',
    name: 'Sensor da borboleta (TPS)',
    description: 'Três fios: +5 V, terra dos sensores e sinal. Precisa ser do tipo variável, não chave.',
    pins: [pin('+5V', '+5 V da ECU', 'power'), pin('G', 'Terra dos sensores', 'sensor_ground'), pin('S', 'Sinal', 'signal')],
  }),
  part({
    templateId: 'sensor_hall',
    codePrefix: 'HAL',
    name: 'Sensor Hall (rotação ou fase)',
    description: 'Três fios. Confira se ele trabalha com 5 V ou com 12 V antes de ligar.',
    pins: [pin('+', 'Alimentação do sensor', 'power'), pin('G', 'Terra dos sensores', 'sensor_ground'), pin('S', 'Sinal', 'signal')],
  }),
  part({
    templateId: 'sensor_vr',
    codePrefix: 'VR',
    name: 'Sensor indutivo (rotação ou fase)',
    description: 'Dois fios, sem alimentação. Use par trançado com malha: o sinal é fraco.',
    pins: [pin('+', 'Sinal VR+', 'signal'), pin('-', 'Sinal VR−', 'signal')],
  }),
  part({
    templateId: 'sensor_map',
    codePrefix: 'MAP',
    name: 'Sensor MAP externo',
    description: 'Mede a pressão da admissão. Muitas placas já têm um por dentro: confira antes de comprar.',
    pins: [pin('+5V', '+5 V da ECU', 'power'), pin('G', 'Terra dos sensores', 'sensor_ground'), pin('S', 'Sinal', 'signal')],
  }),
];
