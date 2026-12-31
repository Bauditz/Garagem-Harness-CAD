import { createNode, createWire } from '../../engine/edit';
import { createEmptyProject } from '../../engine/project';
import { HarnessBranch, HarnessNode, HarnessProject, VehicleType, Wire } from '../../types/harness';
import { findTemplate } from '../index';
import type { TemplatePin } from '../templates/types';

export interface SampleNode {
  template: string;
  code: string;
  name?: string;
  x: number;
  y: number;
  /** Só estes pinos da peça entram no exemplo, para o desenho ficar legível. */
  keep?: string[];
  pins?: TemplatePin[];
}

export interface SampleWire extends Partial<Omit<Wire, 'id' | 'branchId' | 'bench'>> {
  /** "código:pino" */
  from: string;
  to: string;
  branch: string;
}

export interface SampleSpec {
  id: string;
  name: string;
  vehicleType: VehicleType;
  bomPrices: Record<string, number>;
  favoriteColors: HarnessProject['favoriteColors'];
  branches: Array<Pick<HarnessBranch, 'id' | 'name' | 'lengthMm' | 'sleeving'>>;
  nodes: SampleNode[];
  wires: SampleWire[];
}

const STRIPES: Record<string, string> = { Preto: '#1e293b', Branco: '#f8fafc', Verde: '#22c55e', Amarelo: '#eab308' };
export const stripe = (name: keyof typeof STRIPES & string, code: string) => ({
  stripeColor: STRIPES[name],
  stripeColorName: `${name} (${code})`,
});

export function buildSample(spec: SampleSpec): HarnessProject {
  const base = createEmptyProject(spec.name, spec.vehicleType);
  let project: HarnessProject = {
    ...base,
    id: spec.id,
    bomPrices: { ...base.bomPrices, ...spec.bomPrices },
    favoriteColors: spec.favoriteColors,
    branches: spec.branches.map((b) => ({ ...base.branches[0], ...b })),
  };

  for (const s of spec.nodes) {
    const tpl = findTemplate(s.template);
    const pins = s.pins ?? tpl.pins.filter((p) => !s.keep || s.keep.includes(p.number));
    const node: HarnessNode = {
      ...createNode(project, { ...tpl, pins }, { x: s.x, y: s.y }),
      code: s.code,
      name: s.name ?? tpl.name,
    };
    project = { ...project, nodes: [...project.nodes, node] };
  }

  const at = (ref: string) => {
    const [code, number] = ref.split(':');
    const node = project.nodes.find((n) => n.code === code);
    const pin = node?.pins.find((p) => p.number === number);
    if (!node || !pin) throw new Error(`Exemplo com ligação errada: ${ref}`);
    return { nodeId: node.id, pinId: pin.id };
  };
  for (const { from, to, branch, ...patch } of spec.wires) {
    const wire = createWire(project, at(from), at(to))!;
    const target = project.branches.find((b) => b.id === branch)!;
    project = {
      ...project,
      wires: [...project.wires, { ...wire, branchId: target.id, lengthMm: target.lengthMm, ...patch }],
    };
  }
  return project;
}
