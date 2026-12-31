import { BomPriceMap, SleevingType } from '../types/harness';

/** Chave de preço de um fio. Bitolas inteiras levam "_0": 4 mm² é wire_4_0. */
export function wirePriceKey(mm2: number): string {
  const text = Number.isInteger(mm2) ? mm2.toFixed(1) : String(mm2);
  return `wire_${text.replace('.', '_')}`;
}

export function sleevingPriceKey(type: SleevingType): string {
  return `sleeving_${type}`;
}

/**
 * Projetos da v2.0.0: a tela gravava "wire_4" mas o cadastro usava "wire_4_0", e conduíte
 * e fita usavam o preço da malha. O valor digitado pela pessoa vence o de fábrica.
 */
export function migrateLegacyPrices(prices: BomPriceMap): BomPriceMap {
  const next: BomPriceMap = {};
  const typed: BomPriceMap = {};
  for (const [key, value] of Object.entries(prices)) {
    const legacy = /^wire_(\d+)$/.exec(key);
    if (legacy) typed[wirePriceKey(Number(legacy[1]))] = value;
    else next[key] = value;
  }
  if (next.sleeving_braided !== undefined) {
    next.sleeving_loom ??= next.sleeving_braided;
    next.sleeving_cloth_tape ??= next.sleeving_braided;
  }
  return { ...next, ...typed };
}

export const DEFAULT_PRICES: BomPriceMap = {
  wire_0_5: 3.5,
  wire_0_75: 4.5,
  wire_1_5: 6,
  wire_2_5: 8.5,
  wire_4_0: 12,
  sleeving_dr25: 38,
  sleeving_braided: 14,
  connector_unit: 28,
  splice_unit: 6.5,
};
