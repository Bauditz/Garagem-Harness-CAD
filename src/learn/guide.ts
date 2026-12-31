import { runDrc } from '../engine/drc';
import { HarnessNode, HarnessProject } from '../types/harness';

/** Um pino citado pelo passo: peça da biblioteca + número do pino. */
export interface PinTarget {
  templateId: string;
  pin: string;
}

export type GuideAction =
  | { kind: 'add'; templateId: string; label: string; x: number; y: number }
  | { kind: 'connect'; from: PinTarget; to: PinTarget }
  | { kind: 'goto'; tab: 'check' | 'bom' | 'cutlist'; label: string };

export interface GuideStep {
  id: string;
  title: string;
  text: string;
  why: string;
  action: GuideAction;
}

export interface Guide {
  id: string;
  name: string;
  steps: GuideStep[];
}

const add = (
  id: string,
  templateId: string,
  x: number,
  y: number,
  title: string,
  text: string,
  why: string
): GuideStep => ({
  id,
  title,
  text,
  why,
  action: { kind: 'add', templateId, label: 'Colocar no desenho', x, y },
});

const connect = (
  id: string,
  from: [string, string],
  to: [string, string],
  title: string,
  text: string,
  why: string
): GuideStep => ({
  id,
  title,
  text,
  why,
  action: {
    kind: 'connect',
    from: { templateId: from[0], pin: from[1] },
    to: { templateId: to[0], pin: to[1] },
  },
});

export const AUX_LAMP_GUIDE: Guide = {
  id: 'farol_auxiliar',
  name: 'Farol auxiliar com relé',
  steps: [
    add('bat', 'battery_12v', 40, 60, 'Comece pela bateria', 'Ela é a fonte de energia do circuito.',
      'A corrente sai do positivo, passa pela carga e precisa voltar ao negativo. Sem o caminho de volta, nada funciona.'),
    add('fb', 'fusebox_6', 340, 60, 'Coloque a caixa de fusíveis', 'Cada circuito ganha o seu próprio fusível.',
      'Se um fio encostar no chassi, o fusível queima e corta a corrente antes de o fio pegar fogo.'),
    add('rly', 'relay_din_4', 640, 60, 'Coloque um relé de 4 pinos', 'Ele liga o farol a partir de um comando fraco.',
      'O botão do guidão não aguenta a corrente do farol. O relé aguenta, e o botão só precisa acionar o relé.'),
    add('bt', 'switch_onoff', 340, 340, 'Coloque o botão', 'É ele que você vai apertar para acender o farol.',
      'Pelo botão passa só a corrente da bobina do relé, bem menor que 1 A.'),
    add('fr', 'lamp', 940, 60, 'Coloque o farol', 'Ele é a carga: a peça que usa a energia.',
      'Para saber a corrente, divida a potência pela tensão. Um farol de 55 W em 13,8 V puxa cerca de 4 A.'),
    add('gnd', 'ground_point', 640, 340, 'Coloque o ponto de terra', 'É o parafuso no chassi por onde a corrente volta.',
      'Terra ruim é a causa mais comum de farol fraco e defeito que vai e volta. Lixe a tinta antes de parafusar.'),
    connect('w1', ['battery_12v', '+'], ['fusebox_6', 'BUS'], 'Leve energia aos fusíveis',
      'Clique no pino + da bateria e depois no pino BUS da caixa de fusíveis.',
      'Esse fio ainda não tem proteção. Na montagem, deixe-o o mais curto que conseguir.'),
    connect('w2', ['fusebox_6', 'F4'], ['relay_din_4', '30'], 'Fusível até o relé',
      'Clique em F4 na caixa de fusíveis e depois no pino 30 do relé.',
      'O pino 30 é a entrada de força do relé.'),
    connect('w3', ['relay_din_4', '87'], ['lamp', '+'], 'Relé até o farol',
      'Clique no pino 87 do relé e depois no + do farol.',
      'Quando o relé arma, ele une o 30 ao 87 e a energia chega ao farol.'),
    connect('w4', ['lamp', '-'], ['ground_point', 'GND'], 'Terra do farol',
      'Clique no − do farol e depois no ponto de terra.',
      'Esse é o caminho de volta da corrente do farol. Use a mesma bitola do positivo.'),
    connect('w5', ['fusebox_6', 'F5'], ['switch_onoff', '1'], 'Energia para o botão',
      'Clique em F5 na caixa de fusíveis e depois no pino 1 do botão.',
      'O comando fica em um fusível separado: um defeito no botão não derruba o farol, e vice-versa.'),
    connect('w6', ['switch_onoff', '2'], ['relay_din_4', '86'], 'Botão até a bobina',
      'Clique no pino 2 do botão e depois no pino 86 do relé.',
      'Os pinos 85 e 86 são a bobina, um eletroímã que puxa o contato do relé.'),
    connect('w7', ['relay_din_4', '85'], ['ground_point', 'GND'], 'Terra da bobina',
      'Clique no pino 85 do relé e depois no ponto de terra.',
      'A bobina também precisa do caminho de volta. Sem ele, o relé não dá nem o clique.'),
    connect('w8', ['battery_12v', '-'], ['ground_point', 'GND'], 'Feche o circuito',
      'Clique no − da bateria e depois no ponto de terra.',
      'Agora toda corrente que chega ao chassi consegue voltar para a bateria.'),
    {
      id: 'check',
      title: 'Confira o circuito',
      text: 'Abra a Conferência. Se aparecer algum aviso, ele diz o que fazer.',
      why: 'É muito mais barato achar o erro na tela do que com o chicote pronto.',
      action: { kind: 'goto', tab: 'check', label: 'Abrir a Conferência' },
    },
    {
      id: 'bom',
      title: 'Veja o que comprar',
      text: 'O app já somou fios, terminais e fusíveis. Preencha os preços para ver o custo.',
      why: 'Daqui em diante é só cortar, crimpar e testar, seguindo as telas de Montar.',
      action: { kind: 'goto', tab: 'bom', label: 'Abrir a Lista de materiais' },
    },
  ],
};

const GUIDES = [AUX_LAMP_GUIDE];
export const findGuide = (id?: string) => GUIDES.find((g) => g.id === id);

export function resolveTarget(project: HarnessProject, target: PinTarget) {
  const node = project.nodes.find((n: HarnessNode) => n.templateId === target.templateId);
  const pin = node?.pins.find((p) => p.number === target.pin);
  return node && pin ? { nodeId: node.id, pinId: pin.id } : null;
}

function isStepDone(step: GuideStep, project: HarnessProject, visited: ReadonlySet<string>): boolean {
  const { action } = step;
  if (action.kind === 'add') return project.nodes.some((n) => n.templateId === action.templateId);
  if (action.kind === 'connect') {
    const a = resolveTarget(project, action.from);
    const b = resolveTarget(project, action.to);
    if (!a || !b) return false;
    return project.wires.some(
      (w) =>
        (w.fromPinId === a.pinId && w.toPinId === b.pinId) ||
        (w.fromPinId === b.pinId && w.toPinId === a.pinId)
    );
  }
  if (action.tab === 'check') {
    return visited.has('check') && !runDrc(project).some((i) => i.severity === 'error');
  }
  return visited.has(action.tab);
}

/** O estado da aula sai do próprio desenho; desfazer uma ligação volta o passo sozinho. */
export function guideProgress(
  guide: Guide,
  project: HarnessProject,
  visited: ReadonlySet<string>
): { current: GuideStep | null; doneCount: number } {
  const done = guide.steps.map((s) => isStepDone(s, project, visited));
  const next = done.indexOf(false);
  return {
    current: next === -1 ? null : guide.steps[next],
    doneCount: done.filter(Boolean).length,
  };
}
