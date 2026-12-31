import { decimal } from '../format';
import { AMPACITY_A, M22759_16 } from '../catalog/verified';
import { InsulationType } from '../types/harness';

export interface WireGaugeSpec {
  /** Seção nominal do fio métrico. O AWG ao lado é o vizinho mais próximo, não um igual exato. */
  mm2: number;
  awg: string;
  resistanceOhmPerM: number; // Cobre a ~20-40°C conservador
  maxCurrentA: Record<InsulationType, number>;
  odMm: Record<InsulationType, number>;
  weightGPerM: Record<InsulationType, number>;
}

const GAUGE_TABLE: Array<Omit<WireGaugeSpec, 'maxCurrentA'>> = [
  {
    mm2: 0.35,
    awg: '22 AWG',
    resistanceOhmPerM: 0.0544,
    odMm: { tefzel: 1.12, txl: 1.45, pvc: 1.6 },
    weightGPerM: { tefzel: 4.3, txl: 4.8, pvc: 5.5 },
  },
  {
    mm2: 0.5,
    awg: '20 AWG',
    resistanceOhmPerM: 0.0371,
    odMm: { tefzel: 1.32, txl: 1.65, pvc: 1.85 },
    weightGPerM: { tefzel: 6.2, txl: 6.9, pvc: 7.8 },
  },
  {
    mm2: 0.75,
    awg: '18 AWG',
    resistanceOhmPerM: 0.0247,
    odMm: { tefzel: 1.55, txl: 1.95, pvc: 2.15 },
    weightGPerM: { tefzel: 9.1, txl: 10.2, pvc: 11.4 },
  },
  {
    mm2: 1.0,
    awg: '17 AWG',
    resistanceOhmPerM: 0.0185,
    odMm: { tefzel: 1.78, txl: 2.1, pvc: 2.35 },
    weightGPerM: { tefzel: 11.6, txl: 12.8, pvc: 14.2 },
  },
  {
    mm2: 1.5,
    awg: '16 AWG',
    resistanceOhmPerM: 0.0127,
    odMm: { tefzel: 1.96, txl: 2.35, pvc: 2.65 },
    weightGPerM: { tefzel: 15.8, txl: 17.5, pvc: 19.5 },
  },
  {
    mm2: 2.5,
    awg: '14 AWG',
    resistanceOhmPerM: 0.00798,
    odMm: { tefzel: 2.41, txl: 2.85, pvc: 3.2 },
    weightGPerM: { tefzel: 25.0, txl: 27.8, pvc: 30.8 },
  },
  {
    mm2: 4.0,
    awg: '12 AWG',
    resistanceOhmPerM: 0.00495,
    odMm: { tefzel: 2.95, txl: 3.5, pvc: 3.9 },
    weightGPerM: { tefzel: 39.2, txl: 43.0, pvc: 47.5 },
  },
  {
    mm2: 6.0,
    awg: '10 AWG',
    resistanceOhmPerM: 0.0033,
    odMm: { tefzel: 3.65, txl: 4.3, pvc: 4.8 },
    weightGPerM: { tefzel: 59.0, txl: 64.5, pvc: 70.0 },
  },
  {
    mm2: 10.0,
    awg: '8 AWG',
    resistanceOhmPerM: 0.00191,
    odMm: { tefzel: 4.9, txl: 5.7, pvc: 6.3 },
    weightGPerM: { tefzel: 98.0, txl: 106.0, pvc: 115.0 },
  },
];

/**
 * Limite de corrente para fio dentro de um chicote, em área quente. É bem menor que o do fio
 * sozinho ao ar livre. Fontes e grau de confiança em catalog/verified.ts.
 */
export const WIRE_GAUGES: WireGaugeSpec[] = GAUGE_TABLE.map((g) => ({
  ...g,
  maxCurrentA: AMPACITY_A.find((a) => a.mm2 === g.mm2)!.limit,
}));

/** O Tefzel M22759/16 é vendido em AWG, com menos cobre que o fio métrico vizinho. */
const TEFZEL_OHM_PER_M: Record<string, number> = Object.fromEntries(
  M22759_16.rows.map((r) => [`${r.awg} AWG`, r.ohmPerM])
);

export function resistanceOhmPerM(gauge: WireGaugeSpec, insulation: InsulationType): number {
  const tefzel = insulation === 'tefzel' ? TEFZEL_OHM_PER_M[gauge.awg] : undefined;
  return Math.max(gauge.resistanceOhmPerM, tefzel ?? 0);
}

export const STANDARD_FUSES_A = [3, 5, 7.5, 10, 15, 20, 25, 30, 40, 50, 60, 80];

/** Folga entre a corrente da carga e o fusível/fio: 25% evita queima por aquecimento e partida. */
export const FUSE_MARGIN = 1.25;

export function getWireGaugeSpec(mm2: number): WireGaugeSpec {
  return (
    WIRE_GAUGES.find((g) => Math.abs(g.mm2 - mm2) < 0.01) ||
    WIRE_GAUGES.find((g) => g.mm2 >= mm2) ||
    WIRE_GAUGES[WIRE_GAUGES.length - 1]
  );
}

export interface CircuitCalcInput {
  voltageV: number;
  currentA: number;
  lengthM: number;
  roundTrip: boolean;
  maxDropPct: number;
  insulation: InsulationType;
}

export interface CircuitSolution {
  recommendedGauge: WireGaugeSpec;
  voltageDropV: number;
  voltageDropPct: number;
  recommendedFuseA: number;
  fuseType: string;
  needsRelay: boolean;
  /** Ampacidade do fio escolhido: nenhum fusível acima disso o protege. */
  maxSafeFuseForWireA: number;
  /** O que obrigou a subir a bitola: calor (corrente) ou queda de tensão (comprimento). */
  limitedBy: 'ampacity' | 'voltage_drop';
}

export type CircuitCalcResult =
  | ({ ok: true } & CircuitSolution)
  | { ok: false; reason: 'over_capacity' | 'voltage_drop'; message: string };

export function calculateVoltageDropV(
  mm2: number,
  insulation: InsulationType,
  currentA: number,
  conductorLengthM: number
): number {
  return currentA * resistanceOhmPerM(getWireGaugeSpec(mm2), insulation) * conductorLengthM;
}

/**
 * Fusível que aguenta a carga com folga E protege o fio.
 * Devolve null quando nenhum valor comercial atende às duas condições ao mesmo tempo.
 */
export function pickFuseA(loadA: number, wireAmpacityA: number): number | null {
  return (
    STANDARD_FUSES_A.find((f) => f >= loadA * FUSE_MARGIN - 1e-9 && f <= wireAmpacityA) ?? null
  );
}

export function fuseTypeFor(fuseA: number): string {
  if (fuseA <= 30) return 'Mini / ATO (Lâmina)';
  if (fuseA <= 50) return 'Maxi / JCASE';
  return 'MIDI / MEGA';
}

/**
 * Menor bitola que atende, ao mesmo tempo: queda de tensão, ampacidade com folga
 * e existência de um fusível comercial que proteja o fio.
 */
export function calculateCircuitSizing(input: CircuitCalcInput): CircuitCalcResult {
  const conductorM = input.lengthM * (input.roundTrip ? 2 : 1);
  const maxDropV = (input.voltageV * input.maxDropPct) / 100;

  const byCurrent = WIRE_GAUGES.filter(
    (g) => pickFuseA(input.currentA, g.maxCurrentA[input.insulation]) !== null
  );
  if (byCurrent.length === 0) {
    const biggest = WIRE_GAUGES[WIRE_GAUGES.length - 1];
    return {
      ok: false,
      reason: 'over_capacity',
      message: `${decimal(input.currentA)} A passa do que o maior fio da tabela (${decimal(biggest.mm2, 2)} mm²) leva com fusível e folga de 25%. Divida a carga em mais circuitos ou use um cabo de bateria dimensionado por um profissional.`,
    };
  }

  const chosen = byCurrent.find(
    (g) => calculateVoltageDropV(g.mm2, input.insulation, input.currentA, conductorM) <= maxDropV
  );
  if (!chosen) {
    return {
      ok: false,
      reason: 'voltage_drop',
      message: `Nem o maior fio da tabela mantém a queda abaixo de ${input.maxDropPct}% nesse comprimento. Encurte o trecho ou divida a carga em mais circuitos.`,
    };
  }

  const ampacity = chosen.maxCurrentA[input.insulation];
  const voltageDropV = calculateVoltageDropV(chosen.mm2, input.insulation, input.currentA, conductorM);
  const recommendedFuseA = pickFuseA(input.currentA, ampacity)!;

  return {
    ok: true,
    recommendedGauge: chosen,
    voltageDropV,
    voltageDropPct: (voltageDropV / input.voltageV) * 100,
    recommendedFuseA,
    fuseType: fuseTypeFor(recommendedFuseA),
    needsRelay: input.currentA >= 8,
    maxSafeFuseForWireA: ampacity,
    limitedBy: chosen === byCurrent[0] ? 'ampacity' : 'voltage_drop',
  };
}

export interface MotoStatorPreset {
  id: string;
  label: string;
  statorWatts: number;
  phases: 1 | 3;
  baseLoadsW: number;
}

export const MOTO_STATOR_PRESETS: MotoStatorPreset[] = [
  { id: '150cc', label: 'Street / Trail 125–250cc (~180W)', statorWatts: 180, phases: 1, baseLoadsW: 115 },
  { id: '400cc', label: 'Média 300–500cc (~320W Trifásico)', statorWatts: 320, phases: 3, baseLoadsW: 185 },
  { id: '750cc', label: 'Alta 600–1000cc (~450W Trifásico)', statorWatts: 450, phases: 3, baseLoadsW: 260 },
  { id: 'custom_led', label: 'Café Racer / Custom LED (~240W)', statorWatts: 240, phases: 3, baseLoadsW: 110 },
];

/**
 * Relação entre a corrente contínua entregue e a corrente eficaz em cada fio do estator.
 * Ponte trifásica: raiz(2/3) = 0,816. Ponte monofásica com carga resistiva: 1,11.
 */
const PHASE_CURRENT_FACTOR: Record<1 | 3, number> = { 1: 1.11, 3: Math.sqrt(2 / 3) };

export interface StatorCalcResult {
  maxDcCurrentA: number;
  phaseCurrentA: number;
  totalLoadW: number;
  balanceW: number;
  status: 'ok' | 'tight' | 'overload';
  phase: CircuitCalcResult;
  dc: CircuitCalcResult;
}

export function calculateMotoCharging(
  statorWatts: number,
  phases: 1 | 3,
  systemVoltage: number,
  totalLoadW: number,
  cableLengthM: number
): StatorCalcResult {
  const maxDcCurrentA = statorWatts / systemVoltage;
  const phaseCurrentA = maxDcCurrentA * PHASE_CURRENT_FACTOR[phases];
  const balanceW = statorWatts - totalLoadW;

  return {
    maxDcCurrentA,
    phaseCurrentA,
    totalLoadW,
    balanceW,
    status: balanceW >= 40 ? 'ok' : balanceW >= 0 ? 'tight' : 'overload',
    phase: calculateCircuitSizing({
      voltageV: systemVoltage,
      currentA: Math.max(phaseCurrentA, 5),
      lengthM: cableLengthM,
      // A corrente de uma fase sempre volta por outra: o trecho conta duas vezes.
      roundTrip: true,
      maxDropPct: 3,
      insulation: 'txl',
    }),
    dc: calculateCircuitSizing({
      voltageV: systemVoltage,
      currentA: Math.max(maxDcCurrentA, 8),
      lengthM: cableLengthM,
      roundTrip: true,
      maxDropPct: 2.5,
      insulation: 'txl',
    }),
  };
}
