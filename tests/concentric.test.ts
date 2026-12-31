import { describe, expect, it } from 'vitest';
import { analyzeHarness } from '../src/engine/analysis';
import { analyzeBranchConcentric, DR25_CATALOG, pickDr25 } from '../src/engine/concentric';
import { createBranch, normalizeProject } from '../src/engine/project';
import { HarnessProject, Wire } from '../src/types/harness';

function wires(gauges: number[], branchId = 'b'): Wire[] {
  const p = normalizeProject({
    nodes: [],
    wires: gauges.map((gaugeMm2, i) => ({ id: `w${i}`, label: `F${i}`, gaugeMm2, branchId, lengthMm: 1000 })),
  }) as HarnessProject;
  return p.wires;
}

describe('trança concêntrica', () => {
  it('nenhum fio se sobrepõe, com qualquer mistura de bitolas', () => {
    const sizes = [0.35, 0.5, 0.75, 1, 1.5, 2.5, 4, 6, 10];
    for (let n = 1; n <= 40; n++) {
      const mix = Array.from({ length: n }, (_, i) => sizes[(i * 7 + n) % sizes.length]);
      const a = analyzeBranchConcentric(createBranch('x'), wires(mix));
      expect(a.placedWires.filter((w) => !w.isFiller)).toHaveLength(n);
      for (let i = 0; i < a.placedWires.length; i++) {
        for (let j = i + 1; j < a.placedWires.length; j++) {
          const [p, q] = [a.placedWires[i], a.placedWires[j]];
          expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan((p.odMm + q.odMm) / 2 - 0.001);
        }
      }
    }
  });

  it('7 fios iguais formam 1 + 6 sem preenchimento', () => {
    const a = analyzeBranchConcentric(createBranch('x'), wires(Array(7).fill(1)));
    expect(a.layers.map((l) => l.wireCount)).toEqual([1, 6]);
    expect(a.fillerCount).toBe(0);
  });

  it('5 fios não precisam de 7 fios de preenchimento', () => {
    expect(analyzeBranchConcentric(createBranch('x'), wires(Array(5).fill(1))).fillerCount).toBeLessThanOrEqual(2);
  });

  it('o termo-retrátil escolhido sempre passa pelo feixe e encolhe até ele', () => {
    for (let od = 1.7; od < 36; od += 0.05) {
      const { size, fit } = pickDr25(od);
      expect(fit).not.toBe('none');
      expect(size.expandedMm).toBeGreaterThan(od);
      expect(size.recoveredMm).toBeLessThan(od);
    }
    expect(pickDr25(60)).toEqual({ size: DR25_CATALOG[DR25_CATALOG.length - 1], fit: 'none' });
  });
});

describe('lista de corte', () => {
  it('a sobra escolhida entra no comprimento de cada fio', () => {
    const branch = createBranch('x');
    const project = {
      ...normalizeProject({ nodes: [], wires: [] })!,
      branches: [branch],
      wires: wires([1], branch.id),
    };
    expect(analyzeHarness({ ...project, cutAllowanceMm: 45 }).rows[0].cutMm).toBe(1090);
    expect(analyzeHarness({ ...project, cutAllowanceMm: 100 }).rows[0].cutMm).toBe(1200);
  });
});
