import { create } from 'zustand';
import { TabId } from '../types/harness';
import { STORAGE_KEY } from './persistence';

const PREFS_KEY = 'garagem_harness_cad_prefs';

export type AppMode = 'beginner' | 'full';

interface Prefs {
  mode: AppMode;
  lastBackupAt: string | null;
  /** Primeira abertura desta versão, para contar o prazo do primeiro lembrete de backup. */
  firstUseAt: string;
}

function loadPrefs(): Prefs {
  const defaults: Prefs = { mode: 'beginner', lastBackupAt: null, firstUseAt: new Date().toISOString() };
  try {
    // Quem já usava a v2.0.0 continua vendo todas as telas.
    if (localStorage.getItem(STORAGE_KEY)) defaults.mode = 'full';
    return { ...defaults, ...JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') };
  } catch {
    return defaults;
  }
}

function savePrefs(prefs: Prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Preferência de tela: perder isso não afeta nenhum projeto.
  }
}

export type Selection = { kind: 'wire' | 'node'; id: string } | null;

export interface Toast {
  id: number;
  text: string;
  tone: 'ok' | 'error';
  action?: { label: string; run: () => void };
}

interface UiState {
  tab: TabId;
  visitedTabs: ReadonlySet<string>;
  selection: Selection;
  prefs: Prefs;
  toasts: Toast[];
  setTab: (tab: TabId) => void;
  select: (selection: Selection) => void;
  /** Leva ao esquemático com o item já selecionado. */
  reveal: (selection: Selection) => void;
  setMode: (mode: AppMode) => void;
  markBackup: () => void;
  /** Esquece o que foi visto: um projeto novo começa a aula do zero. */
  resetVisit: () => void;
  toast: (text: string, options?: { tone?: Toast['tone']; action?: Toast['action'] }) => number;
  dismissToast: (id: number) => void;
}

let toastId = 0;

export const useUiStore = create<UiState>((set, get) => {
  const setPrefs = (patch: Partial<Prefs>) => {
    const prefs = { ...get().prefs, ...patch };
    set({ prefs });
    savePrefs(prefs);
  };
  const prefs = loadPrefs();
  savePrefs(prefs);

  return {
    tab: 'home',
    visitedTabs: new Set(['home']),
    selection: null,
    prefs,
    toasts: [],
    setTab: (tab) => set((s) => ({ tab, visitedTabs: new Set([...s.visitedTabs, tab]) })),
    select: (selection) => set({ selection }),
    reveal: (selection) => {
      get().setTab('schematic');
      set({ selection });
    },
    setMode: (mode) => setPrefs({ mode }),
    markBackup: () => setPrefs({ lastBackupAt: new Date().toISOString() }),
    resetVisit: () => set({ visitedTabs: new Set(['home']), selection: null }),
    toast: (text, options = {}) => {
      const id = ++toastId;
      set((s) => ({
        toasts: [...s.toasts.slice(-2), { id, text, tone: options.tone ?? 'ok', action: options.action }],
      }));
      setTimeout(() => get().dismissToast(id), options.action ? 8000 : 4500);
      return id;
    },
    dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  };
});
