import { create } from 'zustand';
import { NodeTemplate } from '../catalog';
import { createCarSampleProject } from '../catalog/samples/car';
import { createMotoSampleProject } from '../catalog/samples/moto';
import { createSpeeduinoSampleProject } from '../catalog/samples/speeduino';
import * as edit from '../engine/edit';
import { uid } from '../engine/ids';
import { createBranch, createEmptyProject, systemVoltageFor } from '../engine/project';
import { AUX_LAMP_GUIDE } from '../learn/guide';
import {
  CustomColor,
  DrcFix,
  HarnessBranch,
  HarnessNode,
  HarnessProject,
  Pin,
  VehicleType,
  Wire,
} from '../types/harness';
import { loadState, saveState } from './persistence';

const HISTORY_LIMIT = 60;
/** Digitações seguidas no mesmo campo viram um passo só do Desfazer. */
const COALESCE_MS = 900;
const SAVE_DELAY_MS = 250;

type Updater = (p: HarnessProject) => HarnessProject;

interface HarnessStoreState {
  projects: HarnessProject[];
  activeProjectId: string;
  past: HarnessProject[];
  future: HarnessProject[];
  saveStatus: 'saved' | 'saving' | 'error';
  loadNotice: string | null;

  getActiveProject: () => HarnessProject;

  selectProject: (id: string) => void;
  createProject: (name: string, vehicle: VehicleType, start: 'empty' | 'sample' | 'speeduino' | 'guide') => void;
  duplicateActiveProject: () => void;
  deleteProject: (id: string) => void;
  importProjects: (projects: HarnessProject[]) => void;

  undo: () => void;
  redo: () => void;
  /** `coalesceKey` igual em chamadas próximas junta tudo em um passo do Desfazer. */
  updateProject: (updater: Updater, coalesceKey?: string) => void;

  renameProject: (name: string) => void;
  setVehicleType: (vehicle: VehicleType) => void;
  setCutAllowance: (mm: number) => void;
  setBomPrice: (key: string, price: number | null) => void;
  addFavoriteColor: (color: CustomColor) => void;
  removeFavoriteColor: (hex: string) => void;
  toggleTestCheck: (key: string) => void;
  endGuide: () => void;

  addNode: (tpl: NodeTemplate, position?: { x: number; y: number }) => string;
  updateNode: (nodeId: string, patch: Partial<Omit<HarnessNode, 'id' | 'pins'>>) => void;
  moveNode: (nodeId: string, x: number, y: number, dragId: string) => void;
  deleteNode: (nodeId: string) => void;
  addPin: (nodeId: string) => void;
  updatePin: (nodeId: string, pinId: string, patch: Partial<Omit<Pin, 'id'>>) => void;
  deletePin: (nodeId: string, pinId: string) => void;

  connect: (from: edit.PinRef, to: edit.PinRef) => string | null;
  updateWire: (wireId: string, patch: Partial<Wire>) => void;
  deleteWire: (wireId: string) => void;
  toggleWireBench: (wireId: string, field: keyof Wire['bench']) => void;

  addBranch: (name: string) => string;
  updateBranch: (branchId: string, patch: Partial<HarnessBranch>) => void;
  deleteBranch: (branchId: string) => void;
  toggleBranchBench: (branchId: string, field: keyof HarnessBranch['bench']) => void;

  applyFix: (fix: DrcFix) => void;
  insertChargingKit: (kit: edit.ChargingKit) => void;
}

const initial = loadState(window.localStorage);

let lastEdit = { key: '', at: 0 };
let saveTimer: ReturnType<typeof setTimeout> | undefined;

export const useHarnessStore = create<HarnessStoreState>((set, get) => {
  /** Troca a lista de projetos e zera o histórico, que vale só para o projeto aberto. */
  const openProjects = (projects: HarnessProject[], activeProjectId: string) => {
    lastEdit = { key: '', at: 0 };
    set({ projects, activeProjectId, past: [], future: [] });
  };

  const replaceActive = (next: HarnessProject) =>
    get().projects.map((p) => (p.id === get().activeProjectId ? next : p));

  const update = (updater: Updater, coalesceKey = '') => {
    const current = get().getActiveProject();
    const next = updater(current);
    if (next === current) return;

    const now = Date.now();
    const merge = coalesceKey !== '' && coalesceKey === lastEdit.key && now - lastEdit.at < COALESCE_MS;
    lastEdit = { key: coalesceKey, at: now };
    set((s) => ({
      projects: replaceActive({ ...next, updatedAt: new Date().toISOString() }),
      past: merge ? s.past : [...s.past.slice(1 - HISTORY_LIMIT), current],
      future: [],
    }));
  };

  /** Arrastar pode durar mais que a janela de tempo: a chave do arrasto junta tudo. */
  const updateDrag = (updater: Updater, dragId: string) => {
    if (lastEdit.key === dragId) lastEdit.at = Date.now();
    update(updater, dragId);
  };

  return {
    projects: initial.projects,
    activeProjectId: initial.activeProjectId,
    past: [],
    future: [],
    saveStatus: 'saved',
    loadNotice: initial.notice,

    getActiveProject: () => {
      const { projects, activeProjectId } = get();
      return projects.find((p) => p.id === activeProjectId) ?? projects[0];
    },

    selectProject: (id) => openProjects(get().projects, id),

    createProject: (name, vehicle, start) => {
      const id = uid('proj');
      const base =
        start === 'speeduino'
          ? createSpeeduinoSampleProject(id)
          : start === 'sample'
          ? vehicle === 'moto'
            ? createMotoSampleProject(id)
            : createCarSampleProject(id)
          : { ...createEmptyProject(name, vehicle), id };
      const project: HarnessProject = {
        ...base,
        name: name || base.name,
        ...(start === 'guide' ? { guideId: AUX_LAMP_GUIDE.id } : {}),
      };
      openProjects([...get().projects, project], id);
    },

    duplicateActiveProject: () => {
      const active = get().getActiveProject();
      const copy: HarnessProject = {
        ...structuredClone(active),
        id: uid('proj'),
        name: `${active.name} (cópia)`,
        updatedAt: new Date().toISOString(),
      };
      openProjects([...get().projects, copy], copy.id);
    },

    deleteProject: (id) => {
      const { projects, activeProjectId } = get();
      if (projects.length <= 1) return;
      const remaining = projects.filter((p) => p.id !== id);
      if (id === activeProjectId) openProjects(remaining, remaining[0].id);
      else set({ projects: remaining });
    },

    importProjects: (imported) => {
      if (imported.length === 0) return;
      // Identificador novo: importar nunca substitui um projeto que já existe.
      const fresh = imported.map((p) => ({ ...p, id: uid('proj') }));
      openProjects([...get().projects, ...fresh], fresh[0].id);
    },

    undo: () => {
      const { past, future } = get();
      const previous = past[past.length - 1];
      if (!previous) return;
      lastEdit = { key: '', at: 0 };
      set({
        projects: replaceActive(previous),
        past: past.slice(0, -1),
        future: [get().getActiveProject(), ...future],
      });
    },

    redo: () => {
      const { past, future } = get();
      const next = future[0];
      if (!next) return;
      lastEdit = { key: '', at: 0 };
      set({
        projects: replaceActive(next),
        past: [...past, get().getActiveProject()],
        future: future.slice(1),
      });
    },

    updateProject: update,

    renameProject: (name) => update((p) => ({ ...p, name }), 'project-name'),
    setVehicleType: (vehicleType) =>
      update((p) =>
        p.vehicleType === vehicleType
          ? p
          : { ...p, vehicleType, systemVoltage: systemVoltageFor(vehicleType) }
      ),
    setCutAllowance: (mm) => update((p) => ({ ...p, cutAllowanceMm: mm }), 'cut-allowance'),
    setBomPrice: (key, price) =>
      update((p) => {
        const bomPrices = { ...p.bomPrices };
        if (price === null) delete bomPrices[key];
        else bomPrices[key] = price;
        return { ...p, bomPrices };
      }, `price-${key}`),
    addFavoriteColor: (color) =>
      update((p) =>
        p.favoriteColors.some((c) => c.hex.toLowerCase() === color.hex.toLowerCase())
          ? p
          : { ...p, favoriteColors: [...p.favoriteColors, color] }
      ),
    removeFavoriteColor: (hex) =>
      update((p) => ({ ...p, favoriteColors: p.favoriteColors.filter((c) => c.hex !== hex) })),
    toggleTestCheck: (key) =>
      update((p) => ({ ...p, testChecks: { ...p.testChecks, [key]: !p.testChecks[key] } })),
    endGuide: () =>
      update((p) => {
        const { guideId: _ended, ...rest } = p;
        return rest;
      }),

    addNode: (tpl, position) => {
      let id = '';
      update((p) => {
        const node = edit.createNode(p, tpl, position);
        id = node.id;
        return { ...p, nodes: [...p.nodes, node] };
      });
      return id;
    },
    updateNode: (nodeId, patch) =>
      update((p) => edit.patchNode(p, nodeId, patch), `node-${nodeId}-${Object.keys(patch)}`),
    moveNode: (nodeId, x, y, dragId) =>
      updateDrag((p) => edit.patchNode(p, nodeId, { x: Math.max(10, x), y: Math.max(10, y) }), dragId),
    deleteNode: (nodeId) => update((p) => edit.removeNode(p, nodeId)),
    addPin: (nodeId) => update((p) => edit.addPin(p, nodeId)),
    updatePin: (nodeId, pinId, patch) =>
      update((p) => edit.patchPin(p, nodeId, pinId, patch), `pin-${pinId}-${Object.keys(patch)}`),
    deletePin: (nodeId, pinId) => update((p) => edit.removePin(p, nodeId, pinId)),

    connect: (from, to) => {
      const wire = edit.createWire(get().getActiveProject(), from, to);
      if (!wire) return null;
      update((p) => ({ ...p, wires: [...p.wires, wire] }));
      return wire.id;
    },
    updateWire: (wireId, patch) =>
      update((p) => edit.patchWire(p, wireId, patch), `wire-${wireId}-${Object.keys(patch)}`),
    deleteWire: (wireId) => update((p) => edit.removeWire(p, wireId)),
    toggleWireBench: (wireId, field) =>
      update((p) => ({
        ...p,
        wires: p.wires.map((w) =>
          w.id === wireId ? { ...w, bench: { ...w.bench, [field]: !w.bench[field] } } : w
        ),
      })),

    addBranch: (name) => {
      const branch = createBranch(name);
      update((p) => ({ ...p, branches: [...p.branches, branch] }));
      return branch.id;
    },
    updateBranch: (branchId, patch) =>
      update(
        (p) => ({
          ...p,
          branches: p.branches.map((b) => (b.id === branchId ? { ...b, ...patch } : b)),
        }),
        `branch-${branchId}-${Object.keys(patch)}`
      ),
    deleteBranch: (branchId) => update((p) => edit.removeBranch(p, branchId)),
    toggleBranchBench: (branchId, field) =>
      update((p) => ({
        ...p,
        branches: p.branches.map((b) =>
          b.id === branchId ? { ...b, bench: { ...b.bench, [field]: !b.bench[field] } } : b
        ),
      })),

    applyFix: (fix) => update((p) => edit.applyDrcFix(p, fix)),
    insertChargingKit: (kit) => update((p) => edit.insertChargingKit(p, kit)),
  };
});

/** Grava agora o que ainda estiver pendente. */
export function flushSave() {
  if (saveTimer === undefined) return;
  clearTimeout(saveTimer);
  saveTimer = undefined;
  const ok = saveState(window.localStorage, useHarnessStore.getState());
  useHarnessStore.setState({ saveStatus: ok ? 'saved' : 'error' });
}

useHarnessStore.subscribe((state, previous) => {
  if (state.projects === previous.projects && state.activeProjectId === previous.activeProjectId) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, SAVE_DELAY_MS);
  // Se a última gravação falhou, o aviso fica na tela até uma dar certo.
  if (state.saveStatus === 'saved') useHarnessStore.setState({ saveStatus: 'saving' });
});

window.addEventListener('pagehide', flushSave);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushSave();
});
