import { describe, expect, it } from 'vitest';
import {
  STANDARD_FUSES_A,
  WIRE_GAUGES,
  calculateCircuitSizing,
  calculateMotoCharging,
} from '../src/engine/electrical';

const base = {
  voltageV: 13.8,
  lengthM: 0.5,
  roundTrip: true,
  maxDropPct: 3,
  insulation: 'tefzel' as const,
};

describe('dimensionamento', () => {
  it('12,5 A nunca recebe fusível acima do limite do fio', () => {
    const r = calculateCircuitSizing({ ...base, currentA: 12.5 });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.recommendedFuseA).toBeLessThanOrEqual(r.maxSafeFuseForWireA);
  });

  it('100 A avisa que não há solução em vez de sugerir 30 A', () => {
    const r = calculateCircuitSizing({ ...base, currentA: 100 });
    expect(r).toMatchObject({ ok: false, reason: 'over_capacity' });
  });

  it('trecho longo demais avisa pela queda de tensão', () => {
    const r = calculateCircuitSizing({ ...base, currentA: 30, lengthM: 60 });
    expect(r).toMatchObject({ ok: false, reason: 'voltage_drop' });
  });

  it('vale para qualquer corrente, comprimento e isolação', () => {
    for (const insulation of ['tefzel', 'txl', 'pvc'] as const) {
      for (let currentA = 0.1; currentA < 90; currentA += 0.3) {
        for (const lengthM of [0.2, 2, 8]) {
          const r = calculateCircuitSizing({ ...base, currentA, lengthM, insulation });
          if (!r.ok) continue;
          expect(r.recommendedFuseA).toBeLessThanOrEqual(r.maxSafeFuseForWireA);
          expect(r.recommendedFuseA).toBeGreaterThanOrEqual(currentA * 1.25 - 1e-9);
          expect(r.voltageDropPct).toBeLessThanOrEqual(base.maxDropPct);
          expect(STANDARD_FUSES_A).toContain(r.recommendedFuseA);
        }
      }
    }
  });

  it('a tabela de fios cresce em tudo junto com a bitola', () => {
    for (let i = 1; i < WIRE_GAUGES.length; i++) {
      const [thin, thick] = [WIRE_GAUGES[i - 1], WIRE_GAUGES[i]];
      expect(thick.resistanceOhmPerM).toBeLessThan(thin.resistanceOhmPerM);
      for (const ins of ['tefzel', 'txl', 'pvc'] as const) {
        expect(thick.maxCurrentA[ins]).toBeGreaterThanOrEqual(thin.maxCurrentA[ins]);
      }
    }
  });
});

describe('casos que a conferência técnica reproduziu', () => {
  it.each([
    [8.5, 1, 'tefzel'],
    [25, 1, 'pvc'],
    [64.2, 1, 'txl'],
    [60, 6, 'txl'],
  ] as const)('%d A em %d m de %s nunca dá fusível inseguro', (currentA, lengthM, insulation) => {
    const r = calculateCircuitSizing({ ...base, currentA, lengthM, insulation, maxDropPct: 2 });
    if (r.ok) expect(r.recommendedFuseA).toBeLessThanOrEqual(r.maxSafeFuseForWireA);
    else expect(r.message).toBeTruthy();
  });
});

describe('carga da moto', () => {
  it('usa a corrente de linha correta para cada tipo de retificador', () => {
    const tri = calculateMotoCharging(320, 3, 13.8, 185, 0.8);
    const mono = calculateMotoCharging(180, 1, 13.8, 115, 0.8);
    expect(tri.phaseCurrentA / tri.maxDcCurrentA).toBeCloseTo(0.816, 2);
    expect(mono.phaseCurrentA / mono.maxDcCurrentA).toBeCloseTo(1.11, 2);
  });
});
