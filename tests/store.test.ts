import { beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEY } from '../src/store/persistence';
import { flushSave, useHarnessStore } from '../src/store/useHarnessStore';

const store = () => useHarnessStore.getState();
const active = () => store().getActiveProject();

beforeEach(() => {
  vi.useRealTimers();
  store().createProject('Teste', 'moto', 'sample');
});

describe('desfazer', () => {
  it('um arrasto inteiro volta em um passo, e refazer devolve a posição', () => {
    const { id, x, y } = active().nodes[0];
    for (let i = 1; i <= 30; i++) store().moveNode(id, x + i, y, 'arrasto-1');
    expect(store().past).toHaveLength(1);
    store().undo();
    expect(active().nodes[0]).toMatchObject({ x, y });
    store().redo();
    expect(active().nodes[0].x).toBe(x + 30);
  });

  it('digitar um nome conta como um passo; campos diferentes contam separado', () => {
    const wire = active().wires[0];
    for (const label of ['F', 'Fa', 'Far']) store().updateWire(wire.id, { label });
    store().updateWire(wire.id, { gaugeMm2: 4 });
    expect(store().past).toHaveLength(2);
    store().undo();
    expect(active().wires[0]).toMatchObject({ label: 'Far', gaugeMm2: wire.gaugeMm2 });
  });

  it('mover depois de desfazer descarta o refazer antigo', () => {
    store().renameProject('A');
    store().undo();
    store().moveNode(active().nodes[0].id, 500, 500, 'arrasto-2');
    expect(store().future).toEqual([]);
  });

  it('alteração que não muda nada não entra no histórico', () => {
    const color = active().favoriteColors[0];
    store().addFavoriteColor(color);
    expect(store().past).toEqual([]);
  });
});

describe('salvamento', () => {
  it('grava os projetos e avisa quando falta espaço', () => {
    store().renameProject('Gravado');
    flushSave();
    expect(localStorage.getItem(STORAGE_KEY)).toContain('Gravado');

    const full = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    store().renameProject('Sem espaço');
    flushSave();
    expect(store().saveStatus).toBe('error');
    full.mockRestore();
    store().renameProject('Com espaço');
    flushSave();
    expect(store().saveStatus).toBe('saved');
  });
});

describe('projetos', () => {
  it('importar cria cópia e nunca substitui o que já existe', () => {
    const before = store().projects.length;
    store().importProjects([active()]);
    expect(store().projects).toHaveLength(before + 1);
    expect(new Set(store().projects.map((p) => p.id)).size).toBe(before + 1);
  });

  it('excluir outro projeto mantém o atual aberto e o seu histórico', () => {
    const other = store().projects[0].id;
    const current = active().id;
    store().renameProject('Atual');
    store().deleteProject(other);
    expect(active().id).toBe(current);
    expect(store().past).toHaveLength(1);
  });
});
