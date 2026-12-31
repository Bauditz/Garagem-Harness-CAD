import { decimal } from '../format';
import { HarnessBranch, SleevingType, Wire } from '../types/harness';
import { getWireGaugeSpec } from './electrical';

export interface ConcentricPlacedWire {
  wireId: string | null; // null = fio de preenchimento (filler)
  label: string;
  isFiller: boolean;
  layer: number; // 0 = núcleo, 1 = 1ª camada, ...
  angleRad: number;
  x: number;
  y: number;
  odMm: number;
  baseColor: string;
  stripeColor: string | null;
}

export interface Dr25Size {
  code: string;
  expandedMm: number;
  recoveredMm: number;
  idealMinMm: number;
  idealMaxMm: number;
}

/**
 * Faixa de uso do termo-retrátil: o feixe deve ficar entre 20% e 80% do caminho
 * entre o diâmetro encolhido e o expandido.
 */
function dr25(code: string, expandedMm: number, recoveredMm: number): Dr25Size {
  const travel = expandedMm - recoveredMm;
  return {
    code,
    expandedMm,
    recoveredMm,
    idealMinMm: Number((recoveredMm + travel * 0.2).toFixed(1)),
    idealMaxMm: Number((recoveredMm + travel * 0.8).toFixed(1)),
  };
}

export const DR25_CATALOG: Dr25Size[] = [
  dr25('DR-25-1/8', 3.2, 1.6),
  dr25('DR-25-3/16', 4.8, 2.4),
  dr25('DR-25-1/4', 6.4, 3.2),
  dr25('DR-25-3/8', 9.5, 4.8),
  dr25('DR-25-1/2', 12.7, 6.4),
  dr25('DR-25-3/4', 19.1, 9.5),
  dr25('DR-25-1', 25.4, 12.7),
  dr25('DR-25-1-1/2', 38.1, 19.1),
];

export type Dr25Fit = 'ideal' | 'loose' | 'tight' | 'none';

/** Menor medida em que o feixe cabe na faixa ideal; senão, a que serve com menos folga. */
export function pickDr25(bundleOdMm: number): { size: Dr25Size; fit: Dr25Fit } {
  const ideal = DR25_CATALOG.find((d) => bundleOdMm >= d.idealMinMm && bundleOdMm <= d.idealMaxMm);
  if (ideal) return { size: ideal, fit: 'ideal' };

  const usable = DR25_CATALOG.find(
    (d) => bundleOdMm > d.recoveredMm && bundleOdMm < d.expandedMm * 0.95
  );
  if (usable) return { size: usable, fit: bundleOdMm < usable.idealMinMm ? 'loose' : 'tight' };

  const smallest = DR25_CATALOG[0];
  if (bundleOdMm <= smallest.recoveredMm) return { size: smallest, fit: 'loose' };
  return { size: DR25_CATALOG[DR25_CATALOG.length - 1], fit: 'none' };
}

export interface ConcentricLayerSummary {
  layerIndex: number;
  direction: 'CORE' | 'CW' | 'CCW';
  capacity: number;
  wireCount: number;
  fillerCount: number;
  twistFactor: number;
}

export interface BranchPhysicalAnalysis {
  branchId: string;
  wireCount: number;
  fillerCount: number;
  placedWires: ConcentricPlacedWire[];
  layers: ConcentricLayerSummary[];
  bundleOdMm: number;
  minBendRadiusMm: number;
  estimatedWeightG: number;
  recommendedDr25: Dr25Size;
  dr25FitStatus: Dr25Fit;
  sleevingLabel: string;
  wireLayerMap: Record<string, number>;
}

interface SizedWire {
  wire: Wire;
  od: number;
  weightGPerM: number;
}

interface PlannedLayer {
  items: SizedWire[];
  capacity: number;
  fillers: number;
  centerRadius: number;
  slotOd: number;
}

interface LayoutPlan {
  layers: PlannedLayer[];
  outerRadius: number;
  fillers: number;
}

const MAX_CORE_WIRES = 4;
const DEFAULT_TWIST_STEP = 0.06;

export function twistFactorFor(branch: HarnessBranch | undefined, layerIndex: number): number {
  return branch?.twistFactorByLayer[layerIndex] ?? 1 + layerIndex * DEFAULT_TWIST_STEP;
}

/** Quantos fios de diâmetro `od` cabem lado a lado em volta de um raio. */
function ringCapacity(innerRadius: number, od: number): number {
  const centerRadius = innerRadius + od / 2;
  // A folga evita perder 1 fio por arredondamento no caso clássico 1 + 6.
  return Math.floor(Math.PI / Math.asin(od / (2 * centerRadius)) + 1e-6);
}

function planLayout(sorted: SizedWire[], coreCount: number): LayoutPlan {
  const core = sorted.slice(0, coreCount);
  // O maior fio do anel define o raio; usar a média faria os fios se sobreporem.
  const coreOd = core[0].od;
  const coreRadius = coreCount === 1 ? 0 : coreOd / (2 * Math.sin(Math.PI / coreCount));
  const layers: PlannedLayer[] = [
    { items: core, capacity: coreCount, fillers: 0, centerRadius: coreRadius, slotOd: coreOd },
  ];

  let outerRadius = coreRadius + coreOd / 2;
  let cursor = coreCount;
  let fillers = 0;

  while (cursor < sorted.length) {
    const slotOd = sorted[cursor].od;
    const capacity = ringCapacity(outerRadius, slotOd);
    const items = sorted.slice(cursor, cursor + capacity);
    const layerFillers = capacity - items.length;
    layers.push({
      items,
      capacity,
      fillers: layerFillers,
      centerRadius: outerRadius + slotOd / 2,
      slotOd,
    });
    fillers += layerFillers;
    outerRadius += slotOd;
    cursor += items.length;
  }

  return { layers, outerRadius, fillers };
}

/** Testa núcleos de 1 a 4 fios e fica com o feixe mais fino; no empate, com menos preenchimento. */
function bestLayout(sorted: SizedWire[]): LayoutPlan {
  let best: LayoutPlan | null = null;
  for (let core = 1; core <= Math.min(MAX_CORE_WIRES, sorted.length); core++) {
    const plan = planLayout(sorted, core);
    const thinner = !best || plan.outerRadius < best.outerRadius - 0.01;
    const sameSize = best && Math.abs(plan.outerRadius - best.outerRadius) <= 0.01;
    if (thinner || (sameSize && plan.fillers < best!.fillers)) best = plan;
  }
  return best!;
}

/** Espalha os fios reais pelo anel, para o preenchimento não ficar todo de um lado. */
function fillerSlots(total: number, fillers: number): Set<number> {
  const slots = new Set<number>();
  for (let i = 0; i < fillers; i++) slots.add(Math.floor(((i + 0.5) * total) / fillers));
  return slots;
}

function placeLayer(layer: PlannedLayer, layerIndex: number): ConcentricPlacedWire[] {
  const total = layer.items.length + layer.fillers;
  const isFillerSlot = fillerSlots(total, layer.fillers);
  const queue = [...layer.items];

  return Array.from({ length: total }, (_, slot) => {
    const angleRad = (slot * 2 * Math.PI) / total - Math.PI / 2;
    const item = isFillerSlot.has(slot) ? undefined : queue.shift();
    return {
      wireId: item?.wire.id ?? null,
      label: item?.wire.label ?? 'Fio de preenchimento',
      isFiller: !item,
      layer: layerIndex,
      angleRad,
      x: Math.cos(angleRad) * layer.centerRadius,
      y: Math.sin(angleRad) * layer.centerRadius,
      odMm: item?.od ?? layer.slotOd * 0.92,
      baseColor: item?.wire.baseColor ?? '#475569',
      stripeColor: item?.wire.stripeColor ?? null,
    };
  });
}

function toSizedWires(wires: Wire[]): SizedWire[] {
  return wires
    .map((wire) => {
      const spec = getWireGaugeSpec(wire.gaugeMm2);
      return {
        wire,
        od: spec.odMm[wire.insulation] * (wire.shielded ? 1.25 : 1),
        weightGPerM: spec.weightGPerM[wire.insulation],
      };
    })
    .sort(
      (a, b) =>
        b.od - a.od ||
        // Fios do mesmo par trançado ficam vizinhos.
        (a.wire.twistedPairGroup ?? '').localeCompare(b.wire.twistedPairGroup ?? '')
    );
}

const SLEEVING_WEIGHT_G_PER_M_PER_MM: Record<SleevingType, number> = {
  dr25: 3.8,
  braided: 1.6,
  loom: 2.1,
  cloth_tape: 2.1,
};

/**
 * Empacotamento concêntrico: fios mais grossos no núcleo, camadas em volta com sentido
 * de torção alternado e fios de preenchimento onde a camada não fecha.
 */
export function analyzeBranchConcentric(
  branch: HarnessBranch,
  branchWires: Wire[]
): BranchPhysicalAnalysis {
  const sorted = toSizedWires(branchWires);

  if (sorted.length === 0) {
    return {
      branchId: branch.id,
      wireCount: 0,
      fillerCount: 0,
      placedWires: [],
      layers: [],
      bundleOdMm: 0,
      minBendRadiusMm: 0,
      estimatedWeightG: 0,
      recommendedDr25: DR25_CATALOG[0],
      dr25FitStatus: 'ideal',
      sleevingLabel: 'Sem fios neste ramo',
      wireLayerMap: {},
    };
  }

  const plan = bestLayout(sorted);
  const wireLayerMap: Record<string, number> = {};
  plan.layers.forEach((layer, i) => layer.items.forEach((it) => (wireLayerMap[it.wire.id] = i)));

  // 4% a mais: fio real não encosta perfeitamente.
  const bundleOdMm = Number((plan.outerRadius * 2 * 1.04).toFixed(2));
  const { size, fit } = pickDr25(bundleOdMm);

  const lengthM = branch.lengthMm / 1000;
  const wiresG = sorted.reduce(
    (sum, it) =>
      sum + it.weightGPerM * lengthM * twistFactorFor(branch, wireLayerMap[it.wire.id]),
    0
  );
  const sleevingG = bundleOdMm * SLEEVING_WEIGHT_G_PER_M_PER_MM[branch.sleeving] * lengthM;

  return {
    branchId: branch.id,
    wireCount: sorted.length,
    fillerCount: plan.fillers,
    placedWires: plan.layers.flatMap(placeLayer),
    layers: plan.layers.map((layer, i) => ({
      layerIndex: i,
      direction: i === 0 ? 'CORE' : i % 2 === 1 ? 'CW' : 'CCW',
      capacity: layer.capacity,
      wireCount: layer.items.length,
      fillerCount: layer.fillers,
      twistFactor: twistFactorFor(branch, i),
    })),
    bundleOdMm,
    minBendRadiusMm: Math.round(bundleOdMm * (branch.sleeving === 'dr25' ? 8 : 6)),
    estimatedWeightG: Math.round(wiresG + sleevingG),
    recommendedDr25: size,
    dr25FitStatus: fit,
    sleevingLabel: sleevingName(branch.sleeving, size.code, bundleOdMm),
    wireLayerMap,
  };
}

function sleevingName(type: SleevingType, dr25Code: string, odMm: number): string {
  switch (type) {
    case 'dr25':
      return `Raychem ${dr25Code}`;
    case 'braided':
      return `Malha expansível ${Math.max(4, Math.ceil(odMm * 1.15))} mm`;
    case 'loom':
      return `Conduíte corrugado ${Math.max(6, Math.ceil(odMm * 1.25))} mm`;
    case 'cloth_tape':
      return `Fita de tecido automotiva (feixe de ${decimal(odMm)} mm)`;
  }
}

export const DEFAULT_CUT_ALLOWANCE_MM = 45;

export function calculateWireCutLengthMm(
  wire: Wire,
  branch: HarnessBranch | undefined,
  layerIndex: number,
  allowancePerEndMm: number
): number {
  const baseMm = wire.lengthMm || branch?.lengthMm || 500;
  return Math.round(baseMm * twistFactorFor(branch, layerIndex) + allowancePerEndMm * 2);
}
