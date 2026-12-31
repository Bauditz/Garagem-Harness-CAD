import { describe, expect, it } from 'vitest';
import { findTemplate } from '../src/catalog';
import { createCarSampleProject } from '../src/catalog/samples/car';
import { createMotoSampleProject } from '../src/catalog/samples/moto';
import { cavityLayout, checkCavityRows, mirrorRows, parseCavityText } from '../src/catalog/cavities';
import { analyzeHarness } from '../src/engine/analysis';
import { buildBom } from '../src/engine/bom';
import { runDrc } from '../src/engine/drc';
import * as edit from '../src/engine/edit';
import { nextCode } from '../src/engine/ids';
import { wiresInSameNet } from '../src/engine/nets';
import { createEmptyProject } from '../src/engine/project';
import { canvasSize, nodeHeight } from '../src/engine/schematicLayout';
import { buildTestPlan } from '../src/engine/testPlan';
import { AUX_LAMP_GUIDE, guideProgress, resolveTarget } from '../src/learn/guide';
import { HarnessProject } from '../src/types/harness';

const codes = (p: HarnessProject) => runDrc(p).map((i) => i.code);

/** Monta um circuito com as peças pedidas; as ligações usam "código:pino". */
function build(templates: string[], links: Array<[string, string]>): HarnessProject {
  let p = createEmptyProject('teste', 'moto');
  for (const t of templates) p = edit.addNode(p, findTemplate(t));
  const at = (text: string) => {
    const [code, number] = text.split(':');
    const node = p.nodes.find((n) => n.code === code)!;
    return { nodeId: node.id, pinId: node.pins.find((x) => x.number === number)!.id };
  };
  for (const [a, b] of links) p = edit.connectPins(p, at(a), at(b));
  return p;
}

describe('conferência', () => {
  it('fusível maior que o fio é erro, com correção que funciona', () => {
    let p = build(['fusebox_6', 'lamp'], [['FB1:F2', 'FR1:+']]);
    p = edit.patchWire(p, p.wires[0].id, { gaugeMm2: 0.5 });
    const found = runDrc(p).find((i) => i.code === 'FUSE_OVER_WIRE')!;
    expect(found.fix).toBeDefined();
    expect(codes(edit.applyDrcFix(p, found.fix!))).not.toContain('FUSE_OVER_WIRE');
  });

  it('segue o fusível através de emenda e relé', () => {
    let p = build(
      ['fusebox_6', 'splice_1_4', 'relay_din_4', 'lamp'],
      [['FB1:F2', 'SP1:IN'], ['SP1:D1', 'RLY1:30'], ['RLY1:87', 'FR1:+']]
    );
    p = edit.patchWire(p, p.wires[2].id, { gaugeMm2: 0.35 });
    expect(runDrc(p).find((i) => i.code === 'FUSE_OVER_WIRE')?.wireId).toBe(p.wires[2].id);
  });

  it('acusa bateria sem fusível, curto e relé sem comando', () => {
    expect(codes(build(['battery_12v', 'lamp'], [['BAT1:+', 'FR1:+']]))).toContain('UNFUSED_BATTERY');
    expect(codes(build(['battery_12v', 'ground_point'], [['BAT1:+', 'GND1:GND']]))).toContain('SHORT_CIRCUIT');
    expect(codes(build(['relay_din_4', 'lamp'], [['RLY1:87', 'FR1:+']]))).toContain('RELAY_COIL_OPEN');
  });

  it('todo aviso diz o motivo e o que fazer', () => {
    const p = build(['battery_12v', 'ground_point', 'relay_din_4'], [['BAT1:+', 'GND1:GND'], ['BAT1:+', 'RLY1:30']]);
    for (const i of runDrc(p)) {
      expect(i.title && i.why && i.howTo && (i.wireId || i.nodeId)).toBeTruthy();
    }
  });

  it('avisa quando o terminal não serve no fio ou a via não aguenta', () => {
    let p = build(['housing_DTM04-3P', 'fusebox_6'], [['FB1:F2', 'C1:1']]);
    p = edit.patchWire(p, p.wires[0].id, { gaugeMm2: 4, expectedCurrentA: 10 });
    expect(codes(p)).toEqual(expect.arrayContaining(['TERMINAL_RANGE', 'CONTACT_OVERLOAD']));
  });

  it('macho e fêmea do mesmo conector pedem terminais diferentes', () => {
    const terminal = (housing: string) => {
      const p = build([housing, 'lamp'], [['C1:1', 'FR1:+']]);
      return buildBom(p, analyzeHarness(p)).rows.find((r) => r.key.startsWith('terminal-046'))?.key;
    };
    expect(terminal('housing_DT04-4P')).toBe('terminal-0460-202-16141');
    expect(terminal('housing_DT06-4S')).toBe('terminal-0462-201-16141');
  });

  it('os exemplos de fábrica não têm erro', () => {
    for (const p of [createMotoSampleProject(), createCarSampleProject()]) {
      expect(runDrc(p).filter((i) => i.severity === 'error')).toEqual([]);
    }
  });
});

describe('edição', () => {
  it('código não se repete depois de apagar uma peça', () => {
    expect(nextCode('C', ['C1', 'C3', 'CDI1'])).toBe('C4');
  });

  it('apagar um pino apaga os fios dele', () => {
    const p = build(['battery_12v', 'lamp'], [['BAT1:+', 'FR1:+'], ['BAT1:-', 'FR1:-']]);
    const lamp = p.nodes[1];
    expect(edit.removePin(p, lamp.id, lamp.pins[0].id).wires).toHaveLength(1);
  });

  it('apagar um ramo passa os fios para outro, e o último ramo fica', () => {
    const p = createMotoSampleProject();
    const next = edit.removeBranch(p, 'br-carga');
    expect(next.wires).toHaveLength(p.wires.length);
    expect(next.wires.every((w) => next.branches.some((b) => b.id === w.branchId))).toBe(true);
    const one = { ...p, branches: [p.branches[0]] };
    expect(edit.removeBranch(one, one.branches[0].id)).toBe(one);
  });

  it('peças novas não se sobrepõem e cabem na área de desenho', () => {
    let p = createMotoSampleProject();
    for (let i = 0; i < 20; i++) p = edit.addNode(p, findTemplate('ecu_fueltech_ft450'));
    const size = canvasSize(p);
    for (const n of p.nodes) expect(n.y + nodeHeight(n.pins.length)).toBeLessThan(size.height);
    const fresh = p.nodes.slice(-20);
    for (const a of fresh) for (const b of p.nodes) {
      if (a === b) continue;
      const apart =
        Math.abs(a.x - b.x) >= 230 ||
        a.y + nodeHeight(a.pins.length) <= b.y ||
        b.y + nodeHeight(b.pins.length) <= a.y;
      expect(apart).toBe(true);
    }
  });

  it.each([[1, 2], [3, 3]] as const)('kit de carga de %i fase(s) tem %i fios AC e a saída DC', (phases, ac) => {
    const p = edit.insertChargingKit(createEmptyProject('x', 'moto'), {
      phases, phaseMm2: 6, phaseCurrentA: 14, dcMm2: 6, dcCurrentA: 18, mainFuseA: 25, cableLengthMm: 800,
    });
    expect(p.wires.filter((w) => w.circuitType === 'stator_ac')).toHaveLength(ac);
    expect(p.wires.filter((w) => ['power', 'ground'].includes(w.circuitType))).toHaveLength(3);
    expect(runDrc(p).filter((i) => i.severity === 'error')).toEqual([]);
  });
});

describe('circuito inteiro e teste', () => {
  const p = build(
    ['fusebox_6', 'splice_1_4', 'lamp', 'lamp', 'ground_point'],
    [['FB1:F2', 'SP1:IN'], ['SP1:D1', 'FR1:+'], ['SP1:D2', 'FR2:+'], ['FR1:-', 'GND1:GND']]
  );

  it('acende todos os fios ligados pela emenda e só eles', () => {
    expect(wiresInSameNet(p, p.wires[0].id)).toEqual(new Set(p.wires.slice(0, 3).map((w) => w.id)));
  });

  it('manda medir as pontas do circuito, e o positivo contra o terra', () => {
    const plan = buildTestPlan(p);
    expect(plan.mustBeep.map((s) => `${s.a} ${s.b}`)).toEqual(['FB1:F2 FR1:+', 'FB1:F2 FR2:+', 'FR1:- GND1:GND']);
    expect(plan.mustNotBeep.map((s) => `${s.a} ${s.b}`)).toContain('FR1:+ FR1:-');
    const keys = [...plan.mustBeep, ...plan.mustNotBeep].map((s) => s.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('lista de materiais', () => {
  it('conta terminais, selos, tampões e fusíveis', () => {
    const p = build(['housing_6189-0133', 'lamp', 'fusebox_6'], [['C1:1', 'FR1:+'], ['C1:2', 'FR1:-']]);
    const qty = (key: string) => buildBom(p, analyzeHarness(p)).rows.find((r) => r.key === key)?.qty;
    expect(qty('terminal-1500-0106')).toBe(2);
    expect(qty('seal-7165-0118')).toBe(2);
    expect(qty('lock-6918-0330')).toBe(1);
    expect(qty('plug-7161-9787')).toBe(4);
    expect(qty('fuse-15')).toBe(2);
  });

  it('item sem preço aparece como pendência, não com valor inventado', () => {
    const p = build(['housing_6189-0133', 'lamp'], [['C1:1', 'FR1:+']]);
    const bom = buildBom(p, analyzeHarness(p));
    expect(bom.missingPrices).toBeGreaterThan(0);
    expect(bom.total).toBeCloseTo(bom.rows.reduce((s, r) => s + r.qty * (r.unitPrice ?? 0), 0));
  });
});

describe('vista frontal', () => {
  const layout = (id: string) => cavityLayout(edit.createNode(createEmptyProject('x', 'moto'), findTemplate(id)));

  it('macho e fêmea que se encaixam mostram os mesmos números frente a frente', () => {
    for (const [a, b] of [['DT04-4P', 'DT06-4S'], ['DTM04-3P', 'DTM06-3S'], ['DTM04-6P', 'DTM06-6S'], ['282105-1', '282087-1']]) {
      expect(layout(`housing_${a}`).matingSide).toEqual(layout(`housing_${b}`).wireSide);
      expect(layout(`housing_${a}`).source).toBe('manufacturer');
    }
  });

  it('sem fonte do fabricante, a posição é marcada como não confirmada', () => {
    expect(layout('housing_6189-0133').status).toBe('unconfirmed');
    expect(layout('relay_din_5').source).toBe('manufacturer');
  });

  it('o lado do encaixe é o espelho do lado dos fios', () => {
    const rows = [['1', '2', '3'], ['4', '5']];
    expect(mirrorRows(rows)).toEqual([['3', '2', '1'], ['', '5', '4']]);
    expect(mirrorRows(mirrorRows([['1', '2'], ['3', '4']]))).toEqual([['1', '2'], ['3', '4']]);
  });

  it('confere o arranjo digitado', () => {
    const node = edit.createNode(createEmptyProject('x', 'moto'), findTemplate('housing_DT04-4P'));
    expect(checkCavityRows(parseCavityText('1 2 / 4 3'), node)).toBeNull();
    expect(checkCavityRows(parseCavityText('1 2 / 4 9'), node)).toContain('9');
    expect(checkCavityRows(parseCavityText('1 2 / 4'), node)).toContain('3');
  });
});

describe('aula do farol auxiliar', () => {
  it('seguir os passos termina com um circuito sem nenhum aviso', () => {
    let p: HarnessProject = createEmptyProject('aula', 'moto');
    const seen = new Set(['check', 'bom']);
    for (const step of AUX_LAMP_GUIDE.steps) {
      if (step.action.kind === 'goto') continue;
      expect(guideProgress(AUX_LAMP_GUIDE, p, seen).current?.id).toBe(step.id);
      p =
        step.action.kind === 'add'
          ? edit.addNode(p, findTemplate(step.action.templateId), step.action)
          : edit.connectPins(p, resolveTarget(p, step.action.from)!, resolveTarget(p, step.action.to)!);
    }
    expect(guideProgress(AUX_LAMP_GUIDE, p, seen).current).toBeNull();
    expect(runDrc(p)).toEqual([]);
  });
});
