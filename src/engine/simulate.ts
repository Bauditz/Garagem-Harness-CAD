import { templateOf } from '../catalog';
import { HarnessNode, HarnessProject, Pin } from '../types/harness';

/**
 * Simulador "Ligar a chave". Trata o circuito como ligado ou desligado: segue os contatos
 * fechados da bateria até as cargas, arma relés e queima fusíveis. Não calcula tensões.
 */

export interface SimState {
  /** "peça/controle" → posição da chave. Ausente = repouso. */
  positions: Record<string, number>;
  /** Fusíveis já queimados, por "peça/pino". */
  blown: readonly string[];
  /** Fios que a pessoa mandou encostar no chassi. */
  shorted: readonly string[];
}

export interface SimLoad {
  node: HarnessNode;
  on: boolean;
  reason: 'on' | 'no_power' | 'no_ground';
}

export interface SimEvent {
  cause: 'short' | 'overload';
  fuse: string;
  fuseA: number;
  currentA?: number;
}

export interface SimResult {
  hotWires: Set<string>;
  groundWires: Set<string>;
  loads: SimLoad[];
  relaysOn: Set<string>;
  blown: string[];
  events: SimEvent[];
  /** Curto sem nenhum fusível no caminho: estes fios derretem. */
  burning: string[];
  /** Relé que se desliga sozinho assim que arma. */
  buzzing: boolean;
  hasBattery: boolean;
}

interface Edge {
  a: string;
  b: string;
  wireId?: string;
  fuse?: { key: string; label: string; fuseA: number };
}

const CHASSIS = 'chassi';
export const controlKey = (nodeId: string, controlId: string) => `${nodeId}/${controlId}`;
const lower = (p: Pin) => p.number.toLowerCase();

const pointOf = (node: HarnessNode, pin: Pin) =>
  node.kind === 'splice' ? node.id : node.kind === 'ground_point' ? CHASSIS : `${node.id}/${pin.id}`;

/** Entrada de uma caixa de fusíveis: o barramento, ou o primeiro pino sem fusível. */
const fuseInput = (node: HarnessNode) =>
  node.pins.find((p) => /^(bus|in|bat)$/i.test(p.number)) ?? node.pins.find((p) => !p.fuseA);

function buildEdges(project: HarnessProject, state: SimState, blown: Set<string>, relaysOn: Set<string>): Edge[] {
  const nodes = new Map(project.nodes.map((n) => [n.id, n]));
  const edges: Edge[] = [];

  for (const w of project.wires) {
    const [from, to] = [nodes.get(w.fromNodeId), nodes.get(w.toNodeId)];
    const fromPin = from?.pins.find((p) => p.id === w.fromPinId);
    const toPin = to?.pins.find((p) => p.id === w.toPinId);
    if (!from || !to || !fromPin || !toPin) continue;
    edges.push({ a: pointOf(from, fromPin), b: pointOf(to, toPin), wireId: w.id });
    if (state.shorted.includes(w.id)) edges.push({ a: pointOf(to, toPin), b: CHASSIS });
  }

  for (const node of project.nodes) {
    const join = (a: string, b: string) => {
      const [x, y] = [a, b].map((number) => node.pins.find((p) => lower(p) === number.toLowerCase()));
      if (x && y) edges.push({ a: pointOf(node, x), b: pointOf(node, y) });
    };
    if (node.kind === 'fusebox') {
      const input = fuseInput(node);
      for (const pin of node.pins) {
        const key = `${node.id}/${pin.id}`;
        if (!input || !pin.fuseA || pin === input || blown.has(key)) continue;
        const fuse = { key, label: `${node.code}:${pin.number}`, fuseA: pin.fuseA };
        edges.push({ a: pointOf(node, input), b: pointOf(node, pin), fuse });
      }
    }
    if (node.kind === 'relay') join('30', relaysOn.has(node.id) ? '87' : '87a');
    const tpl = templateOf(node);
    for (const [a, b] of tpl?.joins ?? []) join(a, b);
    for (const control of tpl?.controls ?? []) {
      const position = control.positions[state.positions[controlKey(node.id, control.id)] ?? 0];
      for (const [a, b] of position?.joins ?? []) join(a, b);
    }
  }
  return edges;
}

/** Caminho mais curto a partir de `starts`: para cada ponto alcançado, por qual ligação se chegou. */
function explore(edges: Edge[], starts: string[]): Map<string, { edge: Edge; previous: string } | null> {
  const around = new Map<string, Edge[]>();
  for (const e of edges) for (const p of [e.a, e.b]) around.set(p, [...(around.get(p) ?? []), e]);
  const reached = new Map<string, { edge: Edge; previous: string } | null>(starts.map((s) => [s, null]));
  const queue = [...starts];
  for (let i = 0; i < queue.length; i++) {
    for (const edge of around.get(queue[i]) ?? []) {
      const next = edge.a === queue[i] ? edge.b : edge.a;
      if (reached.has(next)) continue;
      reached.set(next, { edge, previous: queue[i] });
      queue.push(next);
    }
  }
  return reached;
}

function pathTo(reached: ReturnType<typeof explore>, point: string): Edge[] {
  const path: Edge[] = [];
  for (let step = reached.get(point); step; step = reached.get(step.previous)) path.push(step.edge);
  return path;
}

const isLoad = (node: HarnessNode) =>
  ['device', 'moto_module', 'ecu', 'connector'].includes(node.kind) &&
  !templateOf(node)?.controls &&
  !templateOf(node)?.joins &&
  !node.pins.some((p) => p.role === 'stator_ac') &&
  node.pins.some((p) => p.role === 'power' || p.role === 'ignition') &&
  node.pins.some((p) => p.role === 'ground');

export function simulate(project: HarnessProject, state: SimState): SimResult {
  const batteryPoints = (role: 'power' | 'ground') =>
    project.nodes
      .filter((n) => n.kind === 'battery')
      .flatMap((n) => n.pins.filter((p) => p.role === role).map((p) => pointOf(n, p)));
  const [plus, minus] = [batteryPoints('power'), batteryPoints('ground')];

  const blown = new Set(state.blown);
  const events: SimEvent[] = [];
  const burning = new Set<string>();
  let relaysOn = new Set<string>();
  const seenStates = new Set<string>();
  let buzzing = false;
  let edges: Edge[] = [];
  let hot: ReturnType<typeof explore> = new Map();
  let ground: ReturnType<typeof explore> = new Map();
  let loads: SimLoad[] = [];

  const blow = (fuse: NonNullable<Edge['fuse']>, event: Pick<SimEvent, 'cause' | 'currentA'>) => {
    blown.add(fuse.key);
    events.push({ fuse: fuse.label, fuseA: fuse.fuseA, ...event });
    seenStates.clear();
  };

  // Cada volta queima um fusível ou muda os relés, então sempre termina.
  for (let guard = 0; guard < 200; guard++) {
    edges = buildEdges(project, state, blown, relaysOn).filter((e) => !e.wireId || !burning.has(e.wireId));
    hot = explore(edges, plus);

    const shortAt = minus.find((p) => hot.has(p));
    if (shortAt) {
      const path = pathTo(hot, shortAt);
      const fuses = path.flatMap((e) => (e.fuse ? [e.fuse] : []));
      if (fuses.length > 0) {
        blow(fuses.reduce((small, f) => (f.fuseA < small.fuseA ? f : small)), { cause: 'short' });
      } else {
        const wires = path.flatMap((e) => (e.wireId ? [e.wireId] : []));
        // Sem fio no caminho (peças em curto por dentro) não há o que abrir.
        if (wires.length === 0) break;
        wires.forEach((id) => burning.add(id));
      }
      continue;
    }

    ground = explore(edges, minus);
    const nextRelays = new Set(
      project.nodes
        .filter((n) => n.kind === 'relay')
        .filter((n) => {
          const [a, b] = ['85', '86'].map((x) => n.pins.find((p) => p.number === x));
          if (!a || !b) return false;
          const [pa, pb] = [pointOf(n, a), pointOf(n, b)];
          return (hot.has(pa) && ground.has(pb)) || (hot.has(pb) && ground.has(pa));
        })
        .map((n) => n.id)
    );
    const signature = [...nextRelays].sort().join();
    if (signature !== [...relaysOn].sort().join()) {
      if (seenStates.has(signature)) {
        buzzing = true;
        break;
      }
      seenStates.add(signature);
      relaysOn = nextRelays;
      continue;
    }

    loads = project.nodes.filter(isLoad).map((node) => {
      const has = (roles: string[], where: typeof hot) =>
        node.pins.some((p) => p.role && roles.includes(p.role) && where.has(pointOf(node, p)));
      const powered = has(['power', 'ignition'], hot);
      const grounded = has(['ground'], ground);
      const reason = powered && grounded ? 'on' : powered ? 'no_ground' : 'no_power';
      return { node, on: reason === 'on', reason };
    });

    const overloaded = findOverload(project, loads, hot);
    if (!overloaded) break;
    blow(overloaded.fuse, { cause: 'overload', currentA: overloaded.currentA });
  }

  const wiresIn = (reached: typeof hot) => {
    const touched = new Set<string>();
    for (const e of edges) if (e.wireId && reached.has(e.a)) touched.add(e.wireId);
    return touched;
  };
  return {
    hotWires: wiresIn(hot),
    groundWires: wiresIn(ground),
    loads,
    relaysOn,
    blown: [...blown],
    events,
    burning: [...burning],
    buzzing,
    hasBattery: plus.length > 0 && minus.length > 0,
  };
}

/** Soma a corrente das cargas ligadas em cada fusível e devolve o primeiro que passa do limite. */
function findOverload(project: HarnessProject, loads: SimLoad[], hot: ReturnType<typeof explore>) {
  const total = new Map<string, { fuse: NonNullable<Edge['fuse']>; currentA: number }>();
  for (const { node, on } of loads) {
    if (!on) continue;
    for (const pin of node.pins) {
      const point = pointOf(node, pin);
      if ((pin.role !== 'power' && pin.role !== 'ignition') || !hot.has(point)) continue;
      const currentA = project.wires
        .filter((w) => (w.fromNodeId === node.id && w.fromPinId === pin.id) || (w.toNodeId === node.id && w.toPinId === pin.id))
        .reduce((max, w) => Math.max(max, w.expectedCurrentA), 0);
      for (const { fuse } of pathTo(hot, point)) {
        if (!fuse) continue;
        const entry = total.get(fuse.key) ?? { fuse, currentA: 0 };
        entry.currentA += currentA;
        total.set(fuse.key, entry);
      }
    }
  }
  return [...total.values()]
    .filter((t) => t.currentA > t.fuse.fuseA)
    .sort((a, b) => b.currentA / b.fuse.fuseA - a.currentA / a.fuse.fuseA)[0];
}
