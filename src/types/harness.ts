export type VehicleType = 'moto' | 'carro';

export type NodeKind =
  | 'connector'
  | 'ecu'
  | 'moto_module'
  | 'relay'
  | 'fusebox'
  | 'splice'
  | 'battery'
  | 'ground_point'
  | 'device';

export type CircuitType =
  | 'power'
  | 'ground'
  | 'sensor_ground'
  | 'signal'
  | 'can'
  | 'stator_ac'
  | 'ignition';

export type InsulationType = 'tefzel' | 'txl' | 'pvc';

export type ShieldGround = 'none' | 'from' | 'to' | 'both';

export type SleevingType = 'dr25' | 'braided' | 'loom' | 'cloth_tape';

export type TabId =
  | 'home'
  | 'schematic'
  | 'check'
  | 'simulate'
  | 'package'
  | 'versions'
  | 'connections'
  | 'connectors'
  | 'calculator'
  | 'concentric'
  | 'cutlist'
  | 'formboard'
  | 'bom'
  | 'bench'
  | 'test'
  | 'learn';

export interface Pin {
  id: string;
  number: string;
  label: string;
  role?: CircuitType;
  /** Valor do fusível montado nesta via (só faz sentido em caixas de fusíveis). */
  fuseA?: number;
}

export interface HarnessNode {
  id: string;
  code: string;
  name: string;
  kind: NodeKind;
  /** De qual item da biblioteca este componente nasceu. */
  templateId?: string;
  connectorFamily?: string;
  partNumber?: string;
  x: number;
  y: number;
  pins: Pin[];
  /**
   * Posição das cavidades vista pelo LADO DOS FIOS, definida pela pessoa.
   * Cada linha é uma lista de números de pino; string vazia = espaço sem cavidade.
   */
  cavityRows?: string[][];
}

export interface WireBenchStatus {
  cut: boolean;
  crimped: boolean;
  continuity: boolean;
}

export interface Wire {
  id: string;
  label: string;
  fromNodeId: string;
  fromPinId: string;
  toNodeId: string;
  toPinId: string;
  gaugeMm2: number;
  insulation: InsulationType;
  baseColor: string;
  baseColorName: string;
  stripeColor: string | null;
  stripeColorName: string | null;
  lengthMm: number;
  expectedCurrentA: number;
  circuitType: CircuitType;
  branchId: string;
  twistedPairGroup?: string;
  shielded?: boolean;
  /** Onde a malha do cabo blindado vai ao terra. */
  shieldGround?: ShieldGround;
  /** Anéis coloridos de identificação, na ordem em que aparecem perto do terminal. */
  rings?: CustomColor[];
  bench: WireBenchStatus;
}

export interface BranchBenchStatus {
  twisted: boolean;
  sleeved: boolean;
  labeled: boolean;
}

export interface HarnessBranch {
  id: string;
  name: string;
  lengthMm: number;
  sleeving: SleevingType;
  twistFactorByLayer: number[]; // ex: [1.0, 1.06, 1.12, 1.18]
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  /** Ramo de onde este sai no gabarito. undefined = automático; '' = começa separado. */
  parentId?: string;
  /** Distância, em mm, do começo do ramo de origem até a saída deste. */
  attachMm?: number;
  /** Ângulo em relação ao ramo de origem. */
  angleDeg?: number;
  bench: BranchBenchStatus;
}

export interface BomPriceMap {
  [itemKey: string]: number;
}

export interface CustomColor {
  name: string;
  hex: string;
}

export interface HarnessProject {
  id: string;
  name: string;
  vehicleType: VehicleType;
  systemVoltage: number;
  updatedAt: string;
  nodes: HarnessNode[];
  wires: Wire[];
  branches: HarnessBranch[];
  bomPrices: BomPriceMap;
  favoriteColors: CustomColor[];
  /** Sobra de fio somada em CADA ponta na lista de corte, no CSV e na lista de compras. */
  cutAllowanceMm: number;
  /** Medições já feitas no roteiro de teste com multímetro. */
  testChecks: Record<string, boolean>;
  /** Aula guiada em andamento neste projeto. */
  guideId?: string;
  /** Versões guardadas pela pessoa, da mais antiga para a mais nova. */
  snapshots?: ProjectSnapshot[];
}

export interface ProjectSnapshot {
  id: string;
  name: string;
  savedAt: string;
  data: Omit<HarnessProject, 'snapshots'>;
}

export type DrcFix =
  | { kind: 'shield_one_end'; wireId: string; label: string }
  | { kind: 'set_gauge'; wireId: string; gaugeMm2: number; label: string }
  | { kind: 'delete_wire'; wireId: string; label: string }
  | { kind: 'ft450_pinout'; nodeId: string; label: string }
  | { kind: 'pair_can'; wireIds: string[]; label: string }
  | { kind: 'set_branch'; wireId: string; branchId: string; label: string };

export interface DrcIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  code: string;
  /** Nome curto do problema, em linguagem comum. */
  title: string;
  message: string;
  /** Por que isso importa, para quem está aprendendo. */
  why: string;
  /** O que fazer para resolver. */
  howTo: string;
  wireId?: string;
  nodeId?: string;
  /** Correção que o app consegue aplicar sozinho. */
  fix?: DrcFix;
}
