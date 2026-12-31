import { HarnessBranch, HarnessNode, HarnessProject, Pin, Wire } from '../types/harness';
import {
  BranchPhysicalAnalysis,
  analyzeBranchConcentric,
  calculateWireCutLengthMm,
} from './concentric';
import { getWireGaugeSpec } from './electrical';

/** Ponta de um fio já resolvida: conector, pino e o texto curto "C1:3". */
export interface WireEnd {
  node?: HarnessNode;
  pin?: Pin;
  ref: string;
}

export interface WireRow {
  wire: Wire;
  from: WireEnd;
  to: WireEnd;
  branch?: HarnessBranch;
  layerIndex: number;
  cutMm: number;
  awg: string;
}

export interface HarnessAnalysis {
  branches: Array<{ branch: HarnessBranch; analysis: BranchPhysicalAnalysis }>;
  rows: WireRow[];
  nodeById: Map<string, HarnessNode>;
}

function resolveEnd(
  nodeById: Map<string, HarnessNode>,
  nodeId: string,
  pinId: string
): WireEnd {
  const node = nodeById.get(nodeId);
  const pin = node?.pins.find((p) => p.id === pinId);
  return { node, pin, ref: `${node?.code ?? '?'}:${pin?.number ?? '?'}` };
}

/**
 * Tudo o que as telas derivam do projeto, calculado uma vez só.
 * Lista de corte, CSV, etiquetas, compras e bancada leem daqui, então não divergem.
 */
export function analyzeHarness(project: HarnessProject): HarnessAnalysis {
  const nodeById = new Map(project.nodes.map((n) => [n.id, n]));
  const branches = project.branches.map((branch) => ({
    branch,
    analysis: analyzeBranchConcentric(
      branch,
      project.wires.filter((w) => w.branchId === branch.id)
    ),
  }));
  const byBranch = new Map(branches.map((b) => [b.branch.id, b]));

  const rows = project.wires.map((wire): WireRow => {
    const entry = byBranch.get(wire.branchId);
    const layerIndex = entry?.analysis.wireLayerMap[wire.id] ?? 0;
    return {
      wire,
      from: resolveEnd(nodeById, wire.fromNodeId, wire.fromPinId),
      to: resolveEnd(nodeById, wire.toNodeId, wire.toPinId),
      branch: entry?.branch,
      layerIndex,
      cutMm: calculateWireCutLengthMm(wire, entry?.branch, layerIndex, project.cutAllowanceMm),
      awg: getWireGaugeSpec(wire.gaugeMm2).awg,
    };
  });

  return { branches, rows, nodeById };
}
