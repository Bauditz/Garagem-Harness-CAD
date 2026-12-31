import { describe, expect, it } from 'vitest';
import { ALL_TEMPLATES, findTemplate } from '../src/catalog';
import { cavityLayout } from '../src/catalog/cavities';
import { createSpeeduinoSampleProject } from '../src/catalog/samples/speeduino';
import { familyOf } from '../src/catalog/families';
import { runDrc } from '../src/engine/drc';
import { addNode, connectPins, createNode, patchWire } from '../src/engine/edit';
import { createEmptyProject, normalizeProject } from '../src/engine/project';
import { controlKey, simulate } from '../src/engine/simulate';
import { HarnessProject } from '../src/types/harness';

const boards = ALL_TEMPLATES.filter((t) => t.templateId.startsWith('ecu_speeduino'));
const empty = createEmptyProject('T', 'carro');
const labels = (id: string) => Object.fromEntries(findTemplate(id).pins.map((p) => [p.number, p.label]));
const codes = (p: HarnessProject) => runDrc(p).map((i) => i.code);

function link(templates: string[], from: [number, string], to: [number, string], amps?: number) {
  let p = templates.reduce((acc, t) => addNode(acc, findTemplate(t)), empty);
  const ref = ([n, number]: [number, string]) => ({ nodeId: p.nodes[n].id, pinId: p.nodes[n].pins.find((x) => x.number === number)!.id });
  p = connectPins(p, ref(from), ref(to));
  return amps === undefined ? p : patchWire(p, p.wires[0].id, { expectedCurrentA: amps });
}

describe('placas Speeduino', () => {
  it('cada placa tem pinos sem repetição, conector conhecido, fonte e avisos', () => {
    expect(boards).toHaveLength(7);
    for (const b of boards) {
      expect(new Set(b.pins.map((p) => p.number)).size).toBe(b.pins.length);
      expect(familyOf(b), b.name).toBeDefined();
      expect(b.source, b.name).toBeDefined();
      expect(b.notes?.length, b.name).toBeGreaterThan(0);
    }
  });

  it('a vista de frente contém todos os pinos da placa, uma vez cada', () => {
    for (const b of boards.filter((x) => x.face)) {
      const placed = [...b.face!.rows.flat(), ...(b.face!.aside ?? [])].sort();
      expect(placed, b.name).toEqual(b.pins.map((p) => p.number).sort());
      expect(cavityLayout(createNode(empty, b)).source).toBe('board');
    }
  });

  it('v0.4 segue a numeração do manual, em volta do conector', () => {
    const v04 = labels('ecu_speeduino_v04');
    expect([v04['7'], v04['34'], v04['33'], v04['8']].map((l) => l.slice(0, 9))).toEqual(['Ignição 1', 'Ignição 2', 'Ignição 3', 'Ignição 4']);
    expect(v04['25']).toContain('Rotação');
    const rows = cavityLayout(createNode(empty, findTemplate('ecu_speeduino_v04'))).wireSide;
    expect([rows[0], rows[19]]).toEqual([['1', '40'], ['20', '21']]);
  });

  it('apagar um pino não tira os outros do lugar', () => {
    const node = createNode(empty, findTemplate('ecu_speeduino_no2c'));
    const layout = cavityLayout({ ...node, pins: node.pins.filter((p) => p.number !== '2') });
    expect(layout.source).toBe('board');
    expect(layout.wireSide[0].slice(0, 3)).toEqual(['1', '2', '3']);
  });

  it('os limites da biblioteca não vão para o projeto salvo', () => {
    const node = createNode(empty, findTemplate('ecu_speeduino_dropbear_black'));
    expect(Object.keys(node.pins[0]).sort()).toEqual(['id', 'label', 'number', 'role']);
  });
});

describe('avisos da ECU', () => {
  it('fio novo já nasce dentro do limite do pino', () => {
    const p = link(['ecu_speeduino_dropbear_black', 'sensor_tps'], [0, 'A3'], [1, '+5V']);
    expect(p.wires[0].expectedCurrentA).toBe(0.08);
    expect(codes(p)).toEqual([]);
  });

  it('bomba ligada direto na saída da ECU é erro', () => {
    expect(codes(link(['ecu_speeduino_dropbear_grey', 'pump_motor'], [0, 'C7'], [1, '-'], 6))).toContain('ECU_PIN_OVERLOAD');
    expect(codes(link(['ecu_speeduino_dropbear_grey', 'relay_din_4'], [0, 'C7'], [1, '85'], 0.3))).not.toContain('ECU_PIN_OVERLOAD');
  });

  it('bobina comum na saída de ignição é erro', () => {
    expect(codes(link(['ecu_speeduino_v04', 'pump_motor'], [0, '7'], [1, '-'], 6))).toContain('ECU_IGNITION_DIRECT');
    expect(codes(link(['ecu_speeduino_v04', 'coil_smart'], [0, '7'], [1, 'S1']))).not.toContain('ECU_IGNITION_DIRECT');
  });

  it('12 V na saída de 5 V é erro, com ou sem fusível no caminho', () => {
    expect(codes(link(['ecu_speeduino_v04', 'battery_12v'], [0, '13'], [1, '+']))).toContain('ECU_5V_FED');
    expect(codes(link(['ecu_speeduino_v04', 'fusebox_6'], [0, '13'], [1, 'F2']))).toContain('ECU_5V_FED');
    expect(codes(link(['ecu_speeduino_v04', 'fusebox_6'], [0, '12V'], [1, 'F2']))).not.toContain('ECU_5V_FED');
  });
});

describe('exemplo com Speeduino', () => {
  const p = createSpeeduinoSampleProject();

  it('passa na Conferência sem nenhum aviso, também depois de salvo e aberto', () => {
    expect(runDrc(p).map((i) => `${i.code} ${i.message}`)).toEqual([]);
    expect(runDrc(normalizeProject(JSON.parse(JSON.stringify(p)))!)).toEqual([]);
  });

  it('a ECU e a bobina ligam com a chave', () => {
    const key = controlKey(p.nodes.find((n) => n.code === 'IGN1')!.id, 'main');
    const on = (positions: Record<string, number>) =>
      simulate(p, { positions, blown: [], shorted: [] }).loads.filter((l) => l.on).map((l) => l.node.code);
    expect(on({})).toEqual([]);
    expect(on({ [key]: 1 })).toEqual(expect.arrayContaining(['ECU1', 'BOB1']));
  });
});
