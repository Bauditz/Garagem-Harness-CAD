import { describe, expect, it } from 'vitest';
import { READY_CIRCUITS } from '../src/catalog/circuits';
import { createCarSampleProject } from '../src/catalog/samples/car';
import { runDrc } from '../src/engine/drc';
import { insertReadyCircuit } from '../src/engine/edit';
import { createEmptyProject } from '../src/engine/project';
import { SimState, controlKey, simulate } from '../src/engine/simulate';
import { HarnessProject } from '../src/types/harness';

const idle: SimState = { positions: {}, blown: [], shorted: [] };
const build = (id: string, base: HarnessProject = createEmptyProject('T', 'moto')) => {
  const c = READY_CIRCUITS.find((x) => x.id === id)!;
  return insertReadyCircuit(base, c, { loadW: c.loadW, lengthMm: c.lengthMm });
};
const node = (p: HarnessProject, name: RegExp) => p.nodes.find((n) => name.test(n.name))!;
const on = (p: HarnessProject, s: SimState) => simulate(p, s).loads.filter((l) => l.on).map((l) => l.node.name);

describe('circuitos prontos', () => {
  it.each(READY_CIRCUITS.map((c) => c.id))('%s passa na Conferência sem nenhum aviso', (id) => {
    expect(runDrc(build(id)).map((i) => `${i.code} ${i.message}`)).toEqual([]);
  });

  it('entra em um projeto pronto sem repetir bateria nem criar erro', () => {
    const base = createCarSampleProject();
    const next = build('lamp', base);
    expect(next.nodes.filter((n) => n.kind === 'battery')).toHaveLength(1);
    expect(runDrc(next).filter((i) => i.severity === 'error')).toEqual(runDrc(base).filter((i) => i.severity === 'error'));
  });

  it('carga sem solução não muda o projeto', () => {
    const base = createEmptyProject('T', 'moto');
    expect(insertReadyCircuit(base, READY_CIRCUITS[0], { loadW: 5000, lengthMm: 1500 })).toBe(base);
  });
});

describe('simulador', () => {
  it('o farol só acende com o botão ligado, através do relé', () => {
    const p = build('lamp');
    const button = controlKey(node(p, /Botão/).id, 'main');
    expect(on(p, idle)).toEqual([]);
    const lit = simulate(p, { ...idle, positions: { [button]: 1 } });
    expect(lit.relaysOn.size).toBe(1);
    expect(lit.loads.map((l) => l.on)).toEqual([true]);
  });

  it('sem o terra da bateria nada liga', () => {
    const p = build('lamp');
    const cut = { ...p, wires: p.wires.filter((w) => w.label !== 'FAROL-TERRA-BATERIA') };
    const s = { ...idle, positions: { [controlKey(node(p, /Botão/).id, 'main')]: 1 } };
    expect(simulate(cut, s).loads[0].reason).not.toBe('on');
  });

  it('as setas acendem só do lado escolhido', () => {
    const p = build('turn');
    const key = controlKey(node(p, /Chave de seta/).id, 'turn');
    expect(on(p, { ...idle, positions: { [key]: 1 } })).toEqual(['Seta dianteira esquerda', 'Seta traseira esquerda']);
    expect(on(p, { ...idle, positions: { [key]: 2 } })).toEqual(['Seta dianteira direita', 'Seta traseira direita']);
  });

  it('a partida depende do botão e do neutro', () => {
    const p = build('starter');
    const push = { [controlKey(node(p, /Botão de partida/).id, 'main')]: 1 };
    const neutral = { [controlKey(node(p, /neutro/).id, 'main')]: 1 };
    expect(simulate(p, { ...idle, positions: push }).relaysOn.size).toBe(0);
    expect(simulate(p, { ...idle, positions: { ...push, ...neutral } }).relaysOn.size).toBe(1);
  });

  it('curto depois do fusível queima o fusível; antes dele, derrete o fio', () => {
    const p = build('lamp');
    const wire = (label: string) => p.wires.find((w) => w.label === label)!.id;
    const after = simulate(p, { ...idle, shorted: [wire('FAROL-FUSIVEL')] });
    expect(after.events).toMatchObject([{ cause: 'short' }]);
    expect(after.burning).toEqual([]);
    const before = simulate(p, { ...idle, shorted: [wire('FAROL-BATERIA')] });
    expect(before.burning).toContain(wire('FAROL-BATERIA'));
    expect(before.events).toEqual([]);
  });

  it('carga acima do fusível queima por sobrecarga', () => {
    const p = build('lamp');
    const heavy = { ...p, wires: p.wires.map((w) => (w.label === 'FAROL-CARGA' ? { ...w, expectedCurrentA: 50 } : w)) };
    const r = simulate(heavy, { ...idle, positions: { [controlKey(node(p, /Botão/).id, 'main')]: 1 } });
    expect(r.events).toMatchObject([{ cause: 'overload', currentA: 50 }]);
    expect(r.loads[0].on).toBe(false);
  });

  it('relé que corta a própria bobina é apontado como zumbido', () => {
    const p = build('lamp');
    const relay = p.nodes.find((n) => n.kind === 'relay')!;
    const nodes = p.nodes.map((n) => (n === relay ? { ...n, pins: [...n.pins, { id: 'nc', number: '87a', label: '87a' }] } : n));
    const pin = (x: string) => relay.pins.find((q) => q.number === x)!.id;
    const wires = p.wires
      .filter((w) => w.toPinId !== pin('86'))
      .concat({ ...p.wires[0], id: 'self', fromNodeId: relay.id, fromPinId: 'nc', toNodeId: relay.id, toPinId: pin('86') });
    expect(simulate({ ...p, nodes, wires }, idle).buzzing).toBe(true);
  });
});
