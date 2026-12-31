import { useHarnessStore } from '../store/useHarnessStore';
import { useUiStore } from '../store/useUiStore';
import { plural } from '../format';

/**
 * Aviso com Desfazer. Some assim que outra alteração acontece: o botão desfaz sempre a última,
 * e um aviso antigo na tela desfaria a coisa errada.
 */
export function toastWithUndo(text: string) {
  const { projects } = useHarnessStore.getState();
  const ui = useUiStore.getState();
  const id = ui.toast(text, {
    action: { label: 'Desfazer', run: () => useHarnessStore.getState().undo() },
  });
  const stop = useHarnessStore.subscribe((state) => {
    if (state.projects === projects) return;
    stop();
    useUiStore.getState().dismissToast(id);
  });
}

export function deleteNodeWithUndo(nodeId: string) {
  const store = useHarnessStore.getState();
  const project = store.getActiveProject();
  const node = project.nodes.find((n) => n.id === nodeId);
  if (!node) return;
  const wires = project.wires.filter((w) => w.fromNodeId === nodeId || w.toNodeId === nodeId).length;
  store.deleteNode(nodeId);
  const ui = useUiStore.getState();
  ui.select(null);
  toastWithUndo(
    wires ? `${node.code} apagado, junto com ${plural(wires, 'fio', 'fios')}.` : `${node.code} apagado.`
  );
}

export function deleteWireWithUndo(wireId: string) {
  const store = useHarnessStore.getState();
  const wire = store.getActiveProject().wires.find((w) => w.id === wireId);
  if (!wire) return;
  store.deleteWire(wireId);
  const ui = useUiStore.getState();
  if (ui.selection?.id === wireId) ui.select(null);
  toastWithUndo(`Fio "${wire.label}" apagado.`);
}

export function deleteBranchWithUndo(branchId: string) {
  const store = useHarnessStore.getState();
  const project = store.getActiveProject();
  const branch = project.branches.find((b) => b.id === branchId);
  const target = project.branches.find((b) => b.id !== branchId);
  if (!branch || !target) return;
  const moved = project.wires.filter((w) => w.branchId === branchId).length;
  store.deleteBranch(branchId);
  toastWithUndo(
    moved
      ? `Ramo "${branch.name}" apagado. ${plural(moved, 'fio passou', 'fios passaram')} para "${target.name}".`
      : `Ramo "${branch.name}" apagado.`
  );
}

export function startProject(kind: 'empty' | 'sample' | 'speeduino' | 'guide', name = '', vehicle: 'moto' | 'carro' = 'moto') {
  const fallback = {
    empty: vehicle === 'moto' ? 'Chicote da moto' : 'Chicote do carro',
    sample: '',
    speeduino: '',
    guide: 'Meu primeiro circuito',
  }[kind];
  useHarnessStore.getState().createProject(name.trim() || fallback, vehicle, kind);
  const ui = useUiStore.getState();
  ui.resetVisit();
  ui.setTab('schematic');
}
