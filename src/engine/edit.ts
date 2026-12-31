/** Alterações do projeto como funções puras: recebem um projeto e devolvem outro. */
import { findTemplate, templatePinOf } from '../catalog';
import type { ReadyCircuit } from '../catalog/circuits';
import { defaultColorFor } from '../catalog/colors';
import { familyOf, terminalRange } from '../catalog/families';
import type { NodeTemplate } from '../catalog/templates/types';
import {
  CircuitType,
  DrcFix,
  HarnessNode,
  HarnessProject,
  Pin,
  Wire,
} from '../types/harness';
import { MAX_WIRE_DROP_PCT, inferCircuitType, mapProtectingFuses, suggestGaugeMm2, wireAmpacityA } from './circuits';
import { WIRE_GAUGES, calculateCircuitSizing } from './electrical';
import { nextCode, uid } from './ids';
import { fixFt450Pinout } from './legacy';
import { NODE_WIDTH, nodeHeight } from './schematicLayout';
import { createBranch } from './project';

export interface PinRef {
  nodeId: string;
  pinId: string;
}

const NEW_BENCH = { cut: false, crimped: false, continuity: false };

export function createNode(
  project: HarnessProject,
  tpl: NodeTemplate,
  position?: { x: number; y: number }
): HarnessNode {
  const id = uid('node');
  const { x, y } = position ?? freePosition(project, tpl.pins.length);
  return {
    id,
    templateId: tpl.templateId,
    code: nextCode(tpl.codePrefix, project.nodes.map((n) => n.code)),
    name: tpl.name,
    kind: tpl.kind,
    connectorFamily: tpl.connectorFamily,
    partNumber: tpl.partNumber,
    x,
    y,
    // Só o que é da peça da pessoa: limites e avisos continuam na biblioteca.
    pins: tpl.pins.map(({ number, label, role, fuseA }, i) => ({
      id: `${id}-p${i + 1}`,
      number,
      label,
      ...(role ? { role } : {}),
      ...(fuseA ? { fuseA } : {}),
    })),
    ...(tpl.cavityRows ? { cavityRows: tpl.cavityRows } : {}),
  };
}

/** Primeiro espaço livre da grade, para a peça nova nunca nascer em cima de outra. */
export function freePosition(project: HarnessProject, pinCount: number): { x: number; y: number } {
  const height = nodeHeight(pinCount);
  const gap = 30;
  for (let y = 60; ; y += 60) {
    for (let x = 40; x <= 940; x += 300) {
      const hits = project.nodes.some(
        (n) =>
          x < n.x + NODE_WIDTH + gap &&
          x + NODE_WIDTH + gap > n.x &&
          y < n.y + nodeHeight(n.pins.length) + gap &&
          y + height + gap > n.y
      );
      if (!hits) return { x, y };
    }
  }
}

export function addNode(
  project: HarnessProject,
  tpl: NodeTemplate,
  position?: { x: number; y: number }
): HarnessProject {
  return { ...project, nodes: [...project.nodes, createNode(project, tpl, position)] };
}

const findEnd = (project: HarnessProject, ref: PinRef) => {
  const node = project.nodes.find((n) => n.id === ref.nodeId);
  const pin = node?.pins.find((p) => p.id === ref.pinId);
  return node && pin ? { node, pin } : null;
};

const HEAVY: CircuitType[] = ['power', 'ground', 'stator_ac', 'ignition'];

/** Fio novo já com cor de costume, corrente típica e bitola que respeita o fusível. */
export function createWire(project: HarnessProject, from: PinRef, to: PinRef): Wire | null {
  const a = findEnd(project, from);
  const b = findEnd(project, to);
  if (!a || !b) return null;

  const circuitType = inferCircuitType(project, a, b);
  const color = defaultColorFor(circuitType, project);
  const branch = project.branches[0];
  const heavy = HEAVY.includes(circuitType);
  const usualMm2 = Math.min(heavy ? 1.5 : 0.75, maxTerminalMm2(a.node), maxTerminalMm2(b.node));
  const wire: Wire = {
    id: uid('w'),
    label: uniqueLabel(project, `${a.node.code}-${a.pin.number}→${b.node.code}-${b.pin.number}`),
    fromNodeId: a.node.id,
    fromPinId: a.pin.id,
    toNodeId: b.node.id,
    toPinId: b.pin.id,
    gaugeMm2: [...WIRE_GAUGES].reverse().find((g) => g.mm2 <= usualMm2)?.mm2 ?? 0.75,
    insulation: project.vehicleType === 'moto' ? 'txl' : 'tefzel',
    baseColor: color.hex,
    baseColorName: color.name,
    stripeColor: null,
    stripeColorName: null,
    lengthMm: branch?.lengthMm ?? 800,
    expectedCurrentA: Math.min(heavy ? 5 : 0.5, ...[a, b].map((e) => templatePinOf(e.node, e.pin)?.maxA ?? Infinity)),
    circuitType,
    branchId: branch?.id ?? '',
    bench: { ...NEW_BENCH },
  };

  // O fusível pode estar antes de uma emenda ou de um relé: procure no caminho todo.
  const fuse = mapProtectingFuses(
    { ...project, wires: [...project.wires, wire] },
    new Map(project.nodes.map((n) => [n.id, n]))
  ).get(wire.id);
  const better = suggestGaugeMm2(wire, project.systemVoltage, fuse?.fuseA);
  const tooThin = fuse !== undefined && fuse.fuseA > wireAmpacityA(wire);
  return better && (better > wire.gaugeMm2 || tooThin) ? { ...wire, gaugeMm2: better } : wire;
}

function maxTerminalMm2(node: HarnessNode): number {
  const parts = familyOf(node)?.data;
  return parts ? terminalRange(parts)[1] : Infinity;
}

function uniqueLabel(project: HarnessProject, base: string): string {
  const used = new Set(project.wires.map((w) => w.label));
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base} (${n})`)) n++;
  return `${base} (${n})`;
}

export function connectPins(project: HarnessProject, from: PinRef, to: PinRef): HarnessProject {
  const wire = createWire(project, from, to);
  return wire ? { ...project, wires: [...project.wires, wire] } : project;
}

export function patchNode(
  project: HarnessProject,
  nodeId: string,
  patch: Partial<Omit<HarnessNode, 'id' | 'pins'>>
): HarnessProject {
  return { ...project, nodes: project.nodes.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)) };
}

export function removeNode(project: HarnessProject, nodeId: string): HarnessProject {
  return {
    ...project,
    nodes: project.nodes.filter((n) => n.id !== nodeId),
    wires: project.wires.filter((w) => w.fromNodeId !== nodeId && w.toNodeId !== nodeId),
  };
}

const mapPins = (project: HarnessProject, nodeId: string, change: (pins: Pin[]) => Pin[]) => ({
  ...project,
  nodes: project.nodes.map((n) => (n.id === nodeId ? { ...n, pins: change(n.pins) } : n)),
});

export function addPin(project: HarnessProject, nodeId: string): HarnessProject {
  return mapPins(project, nodeId, (pins) => {
    const used = new Set(pins.map((p) => p.number));
    let n = pins.length + 1;
    while (used.has(String(n))) n++;
    return [...pins, { id: uid('pin'), number: String(n), label: `Pino ${n}` }];
  });
}

export function patchPin(
  project: HarnessProject,
  nodeId: string,
  pinId: string,
  patch: Partial<Omit<Pin, 'id'>>
): HarnessProject {
  const node = project.nodes.find((n) => n.id === nodeId);
  const pin = node?.pins.find((p) => p.id === pinId);
  const next = mapPins(project, nodeId, (pins) =>
    pins.map((p) => (p.id === pinId ? { ...p, ...patch } : p))
  );
  // O arranjo desenhado pela pessoa usa o número do pino: renomeie junto.
  if (!pin || !node?.cavityRows || !patch.number || patch.number === pin.number) return next;
  return patchNode(next, nodeId, {
    cavityRows: node.cavityRows.map((r) => r.map((c) => (c === pin.number ? patch.number! : c))),
  });
}

/** Apagar um pino leva junto os fios ligados nele, para não sobrar fio solto. */
export function removePin(project: HarnessProject, nodeId: string, pinId: string): HarnessProject {
  const number = project.nodes.find((n) => n.id === nodeId)?.pins.find((p) => p.id === pinId)?.number;
  const next = mapPins(project, nodeId, (pins) => pins.filter((p) => p.id !== pinId));
  return {
    ...next,
    nodes: next.nodes.map((n) =>
      n.id === nodeId && n.cavityRows
        ? { ...n, cavityRows: n.cavityRows.map((r) => r.map((c) => (c === number ? '' : c))) }
        : n
    ),
    wires: project.wires.filter((w) => w.fromPinId !== pinId && w.toPinId !== pinId),
  };
}

export function patchWire(project: HarnessProject, wireId: string, patch: Partial<Wire>): HarnessProject {
  return { ...project, wires: project.wires.map((w) => (w.id === wireId ? { ...w, ...patch } : w)) };
}

/** Fios do mesmo cabo: os trançados juntos dividem a malha. */
export function cableOf(project: HarnessProject, wire: Wire): Wire[] {
  return wire.twistedPairGroup
    ? project.wires.filter((w) => w.twistedPairGroup === wire.twistedPairGroup)
    : [wire];
}

/** Muda a blindagem do cabo inteiro. As pontas valem para o fio escolhido; um par invertido é espelhado. */
export function patchCable(
  project: HarnessProject,
  wireId: string,
  patch: Pick<Partial<Wire>, 'shielded' | 'shieldGround'>
): HarnessProject {
  const wire = project.wires.find((w) => w.id === wireId);
  if (!wire) return project;
  const cable = new Set(cableOf(project, wire).map((w) => w.id));
  const mirror = { from: 'to', to: 'from', both: 'both', none: 'none' } as const;
  return {
    ...project,
    wires: project.wires.map((w) => {
      if (!cable.has(w.id)) return w;
      const reversed = w.id !== wireId && w.fromNodeId === wire.toNodeId && w.fromNodeId !== wire.fromNodeId;
      const ground = patch.shieldGround && reversed ? mirror[patch.shieldGround] : patch.shieldGround;
      return { ...w, ...patch, ...(ground ? { shieldGround: ground } : {}) };
    }),
  };
}

/** Trança dois fios juntos, ou solta o fio do par quando `otherId` é null. */
export function twistWith(project: HarnessProject, wireId: string, otherId: string | null): HarnessProject {
  const wire = project.wires.find((w) => w.id === wireId);
  const other = project.wires.find((w) => w.id === otherId);
  if (!wire) return project;
  const old = wire.twistedPairGroup;
  const next: HarnessProject = {
    ...project,
    wires: project.wires.map((w) => {
      if (w.id !== wireId && w.id !== otherId) return w;
      if (!other) {
        const { twistedPairGroup: _group, ...loose } = w;
        return loose;
      }
      return {
        ...w,
        twistedPairGroup: other.twistedPairGroup ?? `PAR-${wireId}`,
        ...(other.shielded ? { shielded: true, shieldGround: other.shieldGround } : {}),
      };
    }),
  };
  // Quem sobrou sozinho no par antigo deixa de ser par.
  const left = next.wires.filter((w) => old && w.twistedPairGroup === old);
  if (left.length !== 1) return next;
  const { twistedPairGroup: _group, ...single } = left[0];
  return { ...next, wires: next.wires.map((w) => (w.id === single.id ? single : w)) };
}

export function removeWire(project: HarnessProject, wireId: string): HarnessProject {
  return { ...project, wires: project.wires.filter((w) => w.id !== wireId) };
}

/** Os fios do ramo apagado passam para outro ramo. O último ramo não pode ser apagado. */
export function removeBranch(project: HarnessProject, branchId: string): HarnessProject {
  const remaining = project.branches.filter((b) => b.id !== branchId);
  if (remaining.length === 0 || remaining.length === project.branches.length) return project;
  return {
    ...project,
    branches: remaining,
    wires: project.wires.map((w) =>
      w.branchId === branchId ? { ...w, branchId: remaining[0].id } : w
    ),
  };
}

export function applyDrcFix(project: HarnessProject, fix: DrcFix): HarnessProject {
  switch (fix.kind) {
    case 'set_gauge':
      return patchWire(project, fix.wireId, { gaugeMm2: fix.gaugeMm2 });
    case 'shield_one_end':
      return patchCable(project, fix.wireId, { shieldGround: 'from' });
    case 'delete_wire':
      return removeWire(project, fix.wireId);
    case 'set_branch':
      return patchWire(project, fix.wireId, { branchId: fix.branchId });
    case 'ft450_pinout':
      return {
        ...project,
        nodes: project.nodes.map((n) => (n.id === fix.nodeId ? fixFt450Pinout(n) : n)),
      };
    case 'pair_can': {
      const group = uid('CAN');
      return {
        ...project,
        wires: project.wires.map((w) =>
          fix.wireIds.includes(w.id) ? { ...w, twistedPairGroup: group } : w
        ),
      };
    }
  }
}

export interface ChargingKit {
  phases: 1 | 3;
  phaseMm2: number;
  phaseCurrentA: number;
  dcMm2: number;
  dcCurrentA: number;
  mainFuseA: number;
  cableLengthMm: number;
}

/** Sistema de carga completo: estator, retificador, fusível principal e bateria. */
export function insertChargingKit(project: HarnessProject, kit: ChargingKit): HarnessProject {
  const bottom = Math.max(0, ...project.nodes.map((n) => n.y + nodeHeight(n.pins.length)));
  const y = bottom + 60;
  const branch = createBranch('Carga (estator e retificador)', kit.cableLengthMm);
  let next: HarnessProject = { ...project, branches: [...project.branches, branch] };

  const place = (tpl: NodeTemplate, x: number, nodeY = y): HarnessNode => {
    const node = createNode(next, tpl, { x, y: nodeY });
    next = { ...next, nodes: [...next.nodes, node] };
    return node;
  };

  const phaseNames = kit.phases === 3 ? ['U', 'V', 'W'] : ['A', 'B'];
  const stator = place(
    {
      ...findTemplate('moto_stator'),
      name: kit.phases === 3 ? 'Estator trifásico' : 'Estator monofásico',
      partNumber: '',
      pins: phaseNames.map((number, i) => ({
        number,
        label: `Fase ${i + 1} (AC)`,
        role: 'stator_ac' as const,
      })),
    },
    40
  );
  const rectifier = place(
    {
      ...findTemplate('moto_rectifier'),
      name: kit.phases === 3 ? 'Retificador trifásico' : 'Retificador monofásico',
      partNumber: '',
      pins: [
        ...phaseNames.map((_, i) => ({
          number: `AC${i + 1}`,
          label: `Entrada fase ${i + 1}`,
          role: 'stator_ac' as const,
        })),
        { number: 'DC+', label: 'Saída para a bateria', role: 'power' as const },
        { number: 'DC-', label: 'Negativo', role: 'ground' as const },
      ],
    },
    340
  );
  const fuseTpl = findTemplate('fuse_inline');
  const fuse = place(
    {
      ...fuseTpl,
      name: 'Fusível principal da carga',
      pins: fuseTpl.pins.map((p) => (p.fuseA ? { ...p, fuseA: kit.mainFuseA } : p)),
    },
    640
  );
  const battery =
    next.nodes.find((n) => n.kind === 'battery') ?? place(findTemplate('battery_12v'), 940);

  const at = (node: HarnessNode, find: (p: Pin) => boolean): PinRef => ({
    nodeId: node.id,
    pinId: node.pins.find(find)!.id,
  });
  const number = (n: string) => (p: Pin) => p.number === n;
  const wire = (label: string, from: PinRef, to: PinRef, patch: Partial<Wire>) => {
    const created = createWire(next, from, to)!;
    const complete: Wire = {
      ...created,
      label: uniqueLabel(next, label),
      insulation: 'txl',
      lengthMm: kit.cableLengthMm,
      branchId: branch.id,
      ...patch,
    };
    next = { ...next, wires: [...next.wires, complete] };
  };
  const round1 = (n: number) => Math.round(n * 10) / 10;

  const stripes = [
    { stripeColor: null, stripeColorName: null },
    { stripeColor: '#1e293b', stripeColorName: 'Preto (BK)' },
    { stripeColor: '#f8fafc', stripeColorName: 'Branco (WH)' },
  ];
  phaseNames.forEach((name, i) =>
    wire(`FASE-${name}`, at(stator, number(name)), at(rectifier, number(`AC${i + 1}`)), {
      gaugeMm2: kit.phaseMm2,
      expectedCurrentA: round1(kit.phaseCurrentA),
      ...stripes[i],
    })
  );
  const dc = { gaugeMm2: kit.dcMm2, expectedCurrentA: round1(kit.dcCurrentA) };
  wire('CARGA-POS', at(rectifier, number('DC+')), at(fuse, number('IN')), dc);
  wire('CARGA-BAT', at(fuse, number('OUT')), at(battery, (p) => p.role === 'power'), dc);
  wire('CARGA-NEG', at(rectifier, number('DC-')), at(battery, (p) => p.role === 'ground'), dc);

  return next;
}

const samePoint = (w: Wire, a: PinRef, b: PinRef) =>
  (w.fromNodeId === a.nodeId && w.fromPinId === a.pinId && w.toNodeId === b.nodeId && w.toPinId === b.pinId) ||
  (w.fromNodeId === b.nodeId && w.fromPinId === b.pinId && w.toNodeId === a.nodeId && w.toPinId === a.pinId);

export interface CircuitOptions {
  loadW: number;
  lengthMm: number;
}

/** Fusível e bitola principal de um circuito pronto, ou o motivo de não haver solução. */
export function sizeReadyCircuit(project: HarnessProject, { loadW, lengthMm }: CircuitOptions) {
  return calculateCircuitSizing({
    voltageV: project.systemVoltage,
    currentA: loadW / project.systemVoltage,
    lengthM: lengthMm / 1000,
    roundTrip: true,
    maxDropPct: MAX_WIRE_DROP_PCT,
    insulation: 'txl',
  });
}

/** Coloca um circuito pronto abaixo do desenho, com fusível e bitolas para a carga informada. */
export function insertReadyCircuit(
  project: HarnessProject,
  circuit: ReadyCircuit,
  options: CircuitOptions
): HarnessProject {
  const sizing = sizeReadyCircuit(project, options);
  if (!sizing.ok) return project;
  const currentA = options.loadW / project.systemVoltage;
  const top = Math.max(0, ...project.nodes.map((n) => n.y + nodeHeight(n.pins.length))) + 60;
  const branch = createBranch(circuit.name, options.lengthMm);
  const placed = new Map<string, HarnessNode>();
  // Um projeto recém-criado traz um tronco vazio: use-o em vez de criar outro.
  const reuseBranch = project.wires.length === 0 && project.branches.length === 1;
  let next: HarnessProject = {
    ...project,
    branches: reuseBranch
      ? [{ ...project.branches[0], name: circuit.name, lengthMm: options.lengthMm }]
      : [...project.branches, branch],
  };
  const branchId = reuseBranch ? project.branches[0].id : branch.id;

  for (const part of circuit.parts) {
    const tpl = findTemplate(part.template);
    const shared =
      tpl.kind === 'battery' || tpl.kind === 'ground_point'
        ? next.nodes.find((n) => n.kind === tpl.kind)
        : undefined;
    const node = shared ?? {
      ...createNode(next, { ...tpl, pins: part.pins ?? tpl.pins }, { x: 40 + part.x, y: top + part.y }),
      name: part.name ?? tpl.name,
    };
    if (!shared) {
      if (part.key === 'fus') {
        node.pins = node.pins.map((p) => (p.fuseA ? { ...p, fuseA: sizing.recommendedFuseA } : p));
      }
      next = { ...next, nodes: [...next.nodes, node] };
    }
    placed.set(part.key, node);
  }

  const at = (ref: string): PinRef => {
    const [key, number] = ref.split(':');
    const node = placed.get(key)!;
    // Bateria e terra reaproveitados podem ter outros números: vale a função do pino.
    const pin =
      node.pins.find((p) => p.number === number) ??
      node.pins.find((p) => p.role === (number === '+' ? 'power' : 'ground')) ??
      node.pins[0];
    return { nodeId: node.id, pinId: pin.id };
  };

  const added = new Set<string>();
  for (const spec of circuit.wires) {
    const [from, to] = [at(spec.from), at(spec.to)];
    if (next.wires.some((w) => samePoint(w, from, to))) continue;
    const base = createWire(next, from, to);
    if (!base) continue;
    const color = defaultColorFor(spec.role, next);
    const load = spec.amps ?? currentA * (spec.share ?? 1);
    added.add(base.id);
    next = {
      ...next,
      wires: [
        ...next.wires,
        {
          ...base,
          label: uniqueLabel(next, spec.label),
          circuitType: spec.role,
          baseColor: color.hex,
          baseColorName: color.name,
          insulation: 'txl',
          expectedCurrentA: Math.round(load * 10) / 10,
          lengthMm: options.lengthMm,
          branchId,
        },
      ],
    };
  }

  // Só com o circuito completo dá para saber qual fusível protege cada fio.
  const fuses = mapProtectingFuses(next, new Map(next.nodes.map((n) => [n.id, n])));
  return {
    ...next,
    wires: next.wires.map((w) =>
      added.has(w.id)
        ? { ...w, gaugeMm2: suggestGaugeMm2(w, next.systemVoltage, fuses.get(w.id)?.fuseA) ?? w.gaugeMm2 }
        : w
    ),
  };
}
