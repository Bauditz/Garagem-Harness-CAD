import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { analyzeHarness } from '../src/engine/analysis';
import { buildBom } from '../src/engine/bom';
import { runDrc } from '../src/engine/drc';
import { applyDrcFix } from '../src/engine/edit';
import { cutListCsv, projectJson, backupJson, safeFileName, toCsv } from '../src/engine/exporters';
import { normalizeProject, parseProjectsFile } from '../src/engine/project';
import { wirePriceKey } from '../src/engine/prices';
import { DAMAGED_KEY, LEGACY_BACKUP_KEY, STORAGE_KEY, loadState } from '../src/store/persistence';

const LEGACY = readFileSync(new URL('./fixtures/estado-v2.0.0.json', import.meta.url), 'utf8');

function storageWith(value: string): Storage {
  localStorage.clear();
  localStorage.setItem(STORAGE_KEY, value);
  return localStorage;
}

describe('projetos salvos pela v2.0.0', () => {
  it('abrem com todas as peças, fios e ramos', () => {
    const old = JSON.parse(LEGACY);
    const state = loadState(storageWith(LEGACY));
    expect(state.notice).toBeNull();
    expect(state.activeProjectId).toBe(old.activeProjectId);
    old.projects.forEach((before: any, i: number) => {
      const after = state.projects[i];
      expect(after.name).toBe(before.name);
      const essentials = (n: any) => [n.id, n.code, n.name, n.kind, n.x, n.y, n.pins.map((p: any) => [p.id, p.number, p.label])];
      expect(after.nodes.map(essentials)).toEqual(before.nodes.map(essentials));
      expect(after.wires).toEqual(before.wires);
      expect(after.branches).toEqual(before.branches);
    });
  });

  it('recebem a família de conector certa', () => {
    const [moto, car] = loadState(storageWith(LEGACY)).projects;
    const family = (p: typeof moto, id: string) => p.nodes.find((n) => n.id === id)?.connectorFamily;
    expect(family(moto, 'n-estator')).toBe('Conector de potência');
    expect(family(moto, 'n-cdi')).toBe('Sumitomo MT090');
    expect(family(car, 'n-ft450')).toBe('Superseal 1.0');
  });

  it('avisam da pinagem errada da FT450, e a correção mantém os fios', () => {
    const car = loadState(storageWith(LEGACY)).projects[1];
    const issue = runDrc(car).find((i) => i.code === 'FT450_PINOUT')!;
    const fixed = applyDrcFix(car, issue.fix!);
    const supply = fixed.wires.find((w) => w.label === 'ECU-12V')!;
    const ecu = fixed.nodes.find((n) => n.kind === 'ecu')!;
    expect(ecu.pins.find((p) => p.id === supply.toPinId)?.number).toBe('13');
    expect(fixed.wires).toEqual(car.wires);
    expect(runDrc(fixed).map((i) => i.code)).not.toContain('FT450_PINOUT');
  });

  it('guardam uma cópia antes da primeira gravação', () => {
    const storage = storageWith(LEGACY);
    loadState(storage);
    expect(storage.getItem(LEGACY_BACKUP_KEY)).toBe(LEGACY);
  });

  it('o preço digitado para o fio de 4 mm² aparece na lista de materiais', () => {
    const project = loadState(storageWith(LEGACY)).projects[0];
    const row = buildBom(project, analyzeHarness(project)).rows.find((r) => r.key.startsWith('wire-4-'));
    expect(row?.unitPrice).toBe(17);
  });

  it('o valor do fusível sai do nome do pino e vira um campo', () => {
    const project = loadState(storageWith(LEGACY)).projects[0];
    const box = project.nodes.find((n) => n.kind === 'fusebox')!;
    expect(box.pins.map((p) => p.fuseA)).toEqual([undefined, 30, 15, 15, 10]);
  });
});

describe('dados com problema', () => {
  it('texto ilegível não é jogado fora', () => {
    const storage = storageWith('{"projects": [');
    const state = loadState(storage);
    expect(state.notice).toBeTruthy();
    expect(storage.getItem(DAMAGED_KEY)).toBe('{"projects": [');
  });

  it('um projeto ruim não impede os outros de abrir', () => {
    const good = JSON.parse(LEGACY).projects[0];
    const state = loadState(storageWith(JSON.stringify({ projects: [null, good, { nodes: 3 }], activeProjectId: 'x' })));
    expect(state.projects.map((p) => p.id)).toEqual([good.id]);
    expect(state.notice).toBeTruthy();
  });

  it('campos ausentes recebem valores seguros', () => {
    const p = normalizeProject({ nodes: [{}], wires: [{ gaugeMm2: 'x', baseColor: 'javascript:1' }] })!;
    expect(p.wires[0].gaugeMm2).toBe(0.75);
    expect(p.wires[0].baseColor).toMatch(/^#/);
    expect(() => analyzeHarness(p)).not.toThrow();
  });
});

describe('arquivos', () => {
  const project = normalizeProject(JSON.parse(LEGACY).projects[0])!;

  it('exportar e importar devolve o mesmo projeto', () => {
    expect(parseProjectsFile(projectJson(project))).toEqual([project]);
    expect(parseProjectsFile(backupJson([project, project]))).toHaveLength(2);
    expect(parseProjectsFile('{"a":1}')).toEqual([]);
    expect(parseProjectsFile('não é json')).toEqual([]);
  });

  it('o CSV de corte usa a sobra do projeto', () => {
    const csv = (mm: number) => cutListCsv(analyzeHarness({ ...project, cutAllowanceMm: mm }));
    expect(csv(45)).not.toBe(csv(100));
    expect(csv(45).split('\r\n')).toHaveLength(project.wires.length + 1);
  });

  it('CSV protege texto que parece fórmula e usa vírgula decimal', () => {
    expect(toCsv([['+12V', 0.75, 'a"b']])).toBe('\uFEFF" +12V";0,75;"a""b"');
  });

  it('nome do arquivo perde os acentos, não as letras', () => {
    expect(safeFileName('Ignição São João')).toBe('ignicao-sao-joao');
  });

  it('chave de preço cobre bitola inteira e decimal', () => {
    expect([0.75, 1, 4, 10].map(wirePriceKey)).toEqual(['wire_0_75', 'wire_1_0', 'wire_4_0', 'wire_10_0']);
  });
});
