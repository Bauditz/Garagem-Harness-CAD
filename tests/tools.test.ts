import { describe, expect, it } from 'vitest';
import { createCarSampleProject } from '../src/catalog/samples/car';
import { createMotoSampleProject } from '../src/catalog/samples/moto';
import { analyzeHarness } from '../src/engine/analysis';
import { compareProjects } from '../src/engine/compare';
import { runDrc } from '../src/engine/drc';
import { patchCable, patchWire, removeWire, twistWith } from '../src/engine/edit';
import { cutListCsv } from '../src/engine/exporters';
import { boardBounds, layoutFormboard, parentOf, planSheets } from '../src/engine/formboard';
import { applyPinList, importWires, parseColor, parseGauge, parsePinList, parseTable, previewWireImport } from '../src/engine/importList';
import { createBranch, createEmptyProject, normalizeProject } from '../src/engine/project';

const car = createCarSampleProject();
const length = (p: ReturnType<typeof layoutFormboard>[number]) => Math.hypot(p.end.x - p.start.x, p.end.y - p.start.y);

describe('gabarito em tamanho real', () => {
  it('cada ramo tem o comprimento exato em milímetros', () => {
    for (const p of layoutFormboard(car.branches)) expect(length(p)).toBeCloseTo(p.branch.lengthMm, 6);
  });

  it('todo pedaço do desenho cai em alguma folha', () => {
    const placed = layoutFormboard(car.branches);
    const plan = planSheets(placed);
    for (const p of placed) {
      for (let i = 0; i <= 200; i++) {
        const x = p.start.x + ((p.end.x - p.start.x) * i) / 200;
        const y = p.start.y + ((p.end.y - p.start.y) * i) / 200;
        expect(plan.pages.some(({ view: v }) => x >= v.x && x <= v.x + v.width && y >= v.y && y <= v.y + v.height)).toBe(true);
      }
    }
    expect(plan.pages.length).toBeLessThan(plan.columns * plan.rows + 1);
  });

  it('ramos que apontam um para o outro não travam', () => {
    const [a, b] = [createBranch('A'), createBranch('B')];
    const loop = [{ ...a, parentId: b.id }, { ...b, parentId: a.id }];
    expect(parentOf(loop[0], loop)).toBeNull();
    expect(boardBounds(layoutFormboard(loop)).width).toBeGreaterThan(0);
  });
});

describe('importar lista', () => {
  it('lê Excel colado, ponto e vírgula e aspas', () => {
    expect(parseTable('De\tPara\nA:1\tB:2\n')).toEqual([['De', 'Para'], ['A:1', 'B:2']]);
    expect(parseTable('"a;b";"diz ""oi"""')).toEqual([['a;b', 'diz "oi"']]);
  });

  it('entende bitola em mm² e AWG, e cor por nome ou sigla', () => {
    expect([parseGauge('0,75 mm²'), parseGauge('18 AWG'), parseGauge('18', true), parseGauge('99')]).toEqual([0.75, 0.75, 0.75, null]);
    expect([parseColor('vermelho', [])?.name, parseColor('BK', [])?.name, parseColor('xyz', [])]).toEqual(['Vermelho (RD)', 'Preto (BK)', null]);
  });

  it('cria peças e pinos que faltam e recusa linhas ruins', () => {
    const base = createEmptyProject('T', 'moto');
    const { rows } = previewWireImport(base, 'De;Para;Bitola;Cor\nECU1:13;C1:1;1,5;Vermelho/Preto\nECU1:13;C1:1;1;Azul\nECU1;C1:2;1;Azul');
    expect(rows.map((r) => r.status)).toEqual(['warning', 'error', 'error']);
    const next = importWires(base, rows);
    expect(next.nodes.map((n) => n.code)).toEqual(['ECU1', 'C1']);
    expect(next.wires).toHaveLength(1);
    expect(next.wires[0]).toMatchObject({ gaugeMm2: 1.5, baseColorName: 'Vermelho (RD)', stripeColorName: 'Preto (BK)' });
  });

  it('lista de corte exportada volta igual', () => {
    const csv = cutListCsv(analyzeHarness(car));
    const empty = { ...car, wires: [] };
    const next = importWires(empty, previewWireImport(empty, csv).rows);
    const essentials = (p: typeof car) => p.wires.map((w) => [w.label, w.fromPinId, w.toPinId, w.gaugeMm2, w.baseColor, w.stripeColor, w.lengthMm]);
    expect(essentials(next)).toEqual(essentials(car));
    expect(previewWireImport(car, csv).rows.every((r) => r.messages.includes('Este fio já existe no projeto'))).toBe(true);
  });

  it('lista sem De e Para explica o que falta', () => {
    expect(previewWireImport(car, 'a;b\nc;d').problem).toContain('De e Para');
  });

  it('pinagem de manual atualiza a peça sem perder os fios', () => {
    const ecu = car.nodes.find((n) => n.code === 'ECU1')!;
    const next = applyPinList(ecu, parsePinList('Pino\tFunção\n13\tAlimentação\n99\tReserva').pins);
    expect(next.pins.find((p) => p.number === '13')).toMatchObject({ label: 'Alimentação', id: ecu.pins.find((p) => p.number === '13')!.id });
    expect(next.pins).toHaveLength(ecu.pins.length + 1);
    expect(parsePinList('1;a\n1;b').problem).toContain('mais de uma vez');
  });
});

describe('comparar versões', () => {
  it('mostra só o que muda a montagem', () => {
    const [w, gone] = car.wires;
    let next = removeWire(patchWire(car, w.id, { gaugeMm2: 6 }), gone.id);
    next = { ...next, nodes: next.nodes.map((n, i) => (i === 0 ? { ...n, x: n.x + 99 } : n)) };
    const changes = compareProjects(car, next);
    expect(changes).toHaveLength(2);
    expect(changes.find((c) => c.kind === 'changed')!.details).toEqual(['Bitola: 4 mm² → 6 mm²']);
    expect(changes.find((c) => c.kind === 'removed')!.subject).toContain(gone.label);
    expect(compareProjects(car, car)).toEqual([]);
  });
});

describe('cabos especiais', () => {
  const [high, low] = car.wires.filter((w) => w.twistedPairGroup === 'CAN-A');
  it('a malha vale para o cabo inteiro e só pode ter uma ponta no terra', () => {
    const codes = (g: 'none' | 'both' | 'from') =>
      runDrc(patchCable(car, high.id, { shielded: true, shieldGround: g })).map((i) => i.code).filter((c) => c.startsWith('SHIELD'));
    expect(codes('from')).toEqual([]);
    expect(codes('both')).toEqual(['SHIELD_BOTH_ENDS', 'SHIELD_BOTH_ENDS']);
    expect(codes('none')).toEqual(['SHIELD_FLOATING', 'SHIELD_FLOATING']);
  });

  it('soltar um fio desfaz o par', () => {
    const next = twistWith(car, high.id, null);
    expect(next.wires.filter((w) => w.id === high.id || w.id === low.id).some((w) => w.twistedPairGroup)).toBe(false);
    const again = twistWith(next, high.id, low.id);
    expect(new Set(again.wires.filter((w) => w.id === high.id || w.id === low.id).map((w) => w.twistedPairGroup)).size).toBe(1);
  });

  it('campos novos sobrevivem a salvar e abrir', () => {
    const moto = createMotoSampleProject();
    const rich = normalizeProject({
      ...patchWire(moto, moto.wires[0].id, { shielded: true, shieldGround: 'to', rings: [{ name: 'Azul (BU)', hex: '#3b82f6' }] }),
      branches: moto.branches.map((b) => ({ ...b, parentId: '', attachMm: 10, angleDeg: 20 })),
      snapshots: [{ id: 'v1', name: 'Primeira', savedAt: '2026-12-30T00:00:00.000Z', data: moto }],
    })!;
    expect(rich.wires[0].rings).toHaveLength(1);
    expect(rich.snapshots).toHaveLength(1);
    expect(normalizeProject(JSON.parse(JSON.stringify(rich)))).toEqual(rich);
  });
});
