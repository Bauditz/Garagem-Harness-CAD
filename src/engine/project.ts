import {
  CircuitType,
  HarnessBranch,
  HarnessNode,
  HarnessProject,
  InsulationType,
  NodeKind,
  Pin,
  ProjectSnapshot,
  ShieldGround,
  SleevingType,
  VehicleType,
  Wire,
} from '../types/harness';
import { DEFAULT_CUT_ALLOWANCE_MM } from './concentric';
import { uid } from './ids';
import { migrateLegacyFamily } from './legacy';
import { DEFAULT_PRICES, migrateLegacyPrices } from './prices';

type Raw = Record<string, unknown>;

const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown, fallback: string) => (typeof v === 'string' && v ? v : fallback);
const optionalText = (v: unknown) => (typeof v === 'string' && v ? v : undefined);
const num = (v: unknown, fallback: number, min = -Infinity) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(min, v) : fallback;
const oneOf = <T extends string>(v: unknown, options: readonly T[], fallback: T): T =>
  options.includes(v as T) ? (v as T) : fallback;
const list = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter(isObject) : []);
const hex = (v: unknown, fallback: string) =>
  typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback;

const KINDS: readonly NodeKind[] = [
  'connector', 'ecu', 'moto_module', 'relay', 'fusebox', 'splice', 'battery', 'ground_point', 'device',
];
const CIRCUITS: readonly CircuitType[] = [
  'power', 'ground', 'sensor_ground', 'signal', 'can', 'stator_ac', 'ignition',
];
const INSULATIONS: readonly InsulationType[] = ['tefzel', 'txl', 'pvc'];
const SHIELD_GROUNDS: readonly ShieldGround[] = ['none', 'from', 'to', 'both'];
export const MAX_RINGS = 5;
export const MAX_SNAPSHOTS = 20;
const SLEEVINGS: readonly SleevingType[] = ['dr25', 'braided', 'loom', 'cloth_tape'];

export const systemVoltageFor = (vehicle: VehicleType) => (vehicle === 'moto' ? 13.8 : 14.2);

/** "15A CDI/Ignição" → 15. Só para caixas de fusíveis antigas, que guardavam o valor no nome. */
export function fuseFromLabel(label: string): number | undefined {
  const match = /(\d+(?:[.,]\d+)?)\s*A\b/i.exec(label);
  return match ? Number(match[1].replace(',', '.')) : undefined;
}

const normalizeColors = (v: unknown) =>
  list(v).map((c) => ({ name: text(c.name, 'Cor'), hex: hex(c.hex, '#94a3b8') }));

function normalizeSnapshots(v: unknown): ProjectSnapshot[] {
  return list(v).flatMap((s) => {
    const data = isObject(s.data) ? normalizeProject({ ...s.data, snapshots: undefined }) : null;
    if (!data) return [];
    return [{ id: text(s.id, uid('ver')), name: text(s.name, 'Versão'), savedAt: text(s.savedAt, data.updatedAt), data }];
  });
}

function normalizePin(raw: Raw, index: number, nodeId: string, inferFuse: boolean): Pin {
  const label = typeof raw.label === 'string' ? raw.label : `Pino ${index + 1}`;
  const fuseA = num(raw.fuseA, 0, 0) || (inferFuse ? fuseFromLabel(label) : undefined);
  return {
    id: text(raw.id, `${nodeId}-p${index + 1}`),
    number: text(raw.number, String(index + 1)),
    label,
    ...(CIRCUITS.includes(raw.role as CircuitType) ? { role: raw.role as CircuitType } : {}),
    ...(fuseA ? { fuseA } : {}),
  };
}

function normalizeNode(raw: Raw, legacy: boolean): HarnessNode {
  const id = text(raw.id, uid('node'));
  const kind = oneOf(raw.kind, KINDS, 'connector');
  const cavityRows = Array.isArray(raw.cavityRows)
    ? raw.cavityRows.filter(Array.isArray).map((row) => row.map(String))
    : undefined;
  return {
    id,
    code: text(raw.code, 'C?'),
    name: text(raw.name, 'Sem nome'),
    kind,
    ...(optionalText(raw.templateId) ? { templateId: raw.templateId as string } : {}),
    connectorFamily: optionalText(raw.connectorFamily),
    partNumber: optionalText(raw.partNumber),
    x: num(raw.x, 60),
    y: num(raw.y, 60),
    pins: list(raw.pins).map((p, i) => normalizePin(p, i, id, legacy && kind === 'fusebox')),
    ...(cavityRows?.length ? { cavityRows } : {}),
  };
}

function normalizeWire(raw: Raw): Wire {
  const bench = isObject(raw.bench) ? raw.bench : {};
  const stripe = raw.stripeColor ? hex(raw.stripeColor, '#f8fafc') : null;
  return {
    id: text(raw.id, uid('w')),
    label: typeof raw.label === 'string' ? raw.label : 'Fio',
    fromNodeId: text(raw.fromNodeId, ''),
    fromPinId: text(raw.fromPinId, ''),
    toNodeId: text(raw.toNodeId, ''),
    toPinId: text(raw.toPinId, ''),
    gaugeMm2: num(raw.gaugeMm2, 0.75, 0.1),
    insulation: oneOf(raw.insulation, INSULATIONS, 'txl'),
    baseColor: hex(raw.baseColor, '#94a3b8'),
    baseColorName: text(raw.baseColorName, 'Cinza (GY)'),
    stripeColor: stripe,
    stripeColorName: stripe ? text(raw.stripeColorName, stripe.toUpperCase()) : null,
    lengthMm: num(raw.lengthMm, 500, 1),
    expectedCurrentA: num(raw.expectedCurrentA, 1, 0),
    circuitType: oneOf(raw.circuitType, CIRCUITS, 'signal'),
    branchId: typeof raw.branchId === 'string' ? raw.branchId : '',
    ...(optionalText(raw.twistedPairGroup)
      ? { twistedPairGroup: raw.twistedPairGroup as string }
      : {}),
    ...(raw.shielded ? { shielded: true } : {}),
    ...(SHIELD_GROUNDS.includes(raw.shieldGround as ShieldGround) ? { shieldGround: raw.shieldGround as ShieldGround } : {}),
    ...(list(raw.rings).length ? { rings: normalizeColors(raw.rings).slice(0, MAX_RINGS) } : {}),
    bench: {
      cut: Boolean(bench.cut),
      crimped: Boolean(bench.crimped),
      continuity: Boolean(bench.continuity),
    },
  };
}

function normalizeBranch(raw: Raw): HarnessBranch {
  const bench = isObject(raw.bench) ? raw.bench : {};
  const twist = Array.isArray(raw.twistFactorByLayer)
    ? raw.twistFactorByLayer.map((f, i) => num(f, 1 + i * 0.06, 1))
    : [1, 1.06, 1.12, 1.18];
  return {
    id: text(raw.id, uid('br')),
    name: text(raw.name, 'Ramo'),
    lengthMm: num(raw.lengthMm, 750, 1),
    sleeving: oneOf(raw.sleeving, SLEEVINGS, 'dr25'),
    twistFactorByLayer: twist,
    startX: num(raw.startX, 0),
    startY: num(raw.startY, 0),
    endX: num(raw.endX, 0),
    endY: num(raw.endY, 0),
    ...(typeof raw.parentId === 'string' ? { parentId: raw.parentId } : {}),
    ...(typeof raw.attachMm === 'number' ? { attachMm: num(raw.attachMm, 0, 0) } : {}),
    ...(typeof raw.angleDeg === 'number' ? { angleDeg: num(raw.angleDeg, 0) } : {}),
    bench: {
      twisted: Boolean(bench.twisted),
      sleeved: Boolean(bench.sleeved),
      labeled: Boolean(bench.labeled),
    },
  };
}

/**
 * Porta de entrada de qualquer projeto: navegador, arquivo importado ou exemplo.
 * Completa campos que faltam, converte dados da v2.0.0 e devolve null se não for um projeto.
 */
export function normalizeProject(input: unknown): HarnessProject | null {
  if (!isObject(input) || !Array.isArray(input.nodes) || !Array.isArray(input.wires)) return null;

  const legacy = input.cutAllowanceMm === undefined;
  const vehicleType = oneOf<VehicleType>(input.vehicleType, ['moto', 'carro'], 'moto');
  const prices = isObject(input.bomPrices)
    ? Object.fromEntries(
        Object.entries(input.bomPrices).filter(
          (e): e is [string, number] => typeof e[1] === 'number' && Number.isFinite(e[1])
        )
      )
    : {};

  return {
    id: text(input.id, uid('proj')),
    name: text(input.name, 'Projeto sem nome'),
    vehicleType,
    systemVoltage: num(input.systemVoltage, systemVoltageFor(vehicleType), 1),
    updatedAt: text(input.updatedAt, new Date().toISOString()),
    nodes: list(input.nodes)
      .map((n) => normalizeNode(n, legacy))
      .map((n) => (legacy ? migrateLegacyFamily(n) : n)),
    wires: list(input.wires).map(normalizeWire),
    branches: list(input.branches).map(normalizeBranch),
    bomPrices: legacy ? migrateLegacyPrices(prices) : prices,
    favoriteColors: normalizeColors(input.favoriteColors),
    cutAllowanceMm: num(input.cutAllowanceMm, DEFAULT_CUT_ALLOWANCE_MM, 0),
    testChecks: isObject(input.testChecks)
      ? Object.fromEntries(Object.entries(input.testChecks).map(([k, v]) => [k, Boolean(v)]))
      : {},
    ...(optionalText(input.guideId) ? { guideId: input.guideId as string } : {}),
    ...(list(input.snapshots).length ? { snapshots: normalizeSnapshots(input.snapshots) } : {}),
  };
}

/** Lê um arquivo de um projeto só ou um backup com vários. */
export function parseProjectsFile(content: string): HarnessProject[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content.replace(/^\uFEFF/, ''));
  } catch {
    return [];
  }
  const candidates = isObject(parsed) && Array.isArray(parsed.projects) ? parsed.projects : [parsed];
  return candidates.map(normalizeProject).filter((p): p is HarnessProject => p !== null);
}

export function createBranch(name: string, lengthMm = 750): HarnessBranch {
  return normalizeBranch({ id: uid('br'), name, lengthMm });
}

export function createEmptyProject(name: string, vehicleType: VehicleType): HarnessProject {
  return {
    id: uid('proj'),
    name,
    vehicleType,
    systemVoltage: systemVoltageFor(vehicleType),
    updatedAt: new Date().toISOString(),
    nodes: [],
    wires: [],
    branches: [createBranch('Tronco principal', 1000)],
    bomPrices: { ...DEFAULT_PRICES },
    favoriteColors: [],
    cutAllowanceMm: DEFAULT_CUT_ALLOWANCE_MM,
    testChecks: {},
  };
}
