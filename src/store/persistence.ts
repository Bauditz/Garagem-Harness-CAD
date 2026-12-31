import { createCarSampleProject } from '../catalog/samples/car';
import { createMotoSampleProject } from '../catalog/samples/moto';
import { normalizeProject } from '../engine/project';
import { HarnessProject } from '../types/harness';

/** Mesma chave da v2.0.0, para os projetos já salvos continuarem aparecendo. */
export const STORAGE_KEY = 'garagem_harness_cad_v2_state';
/** Cópia intocada do que existia antes da primeira gravação desta versão. */
export const LEGACY_BACKUP_KEY = 'garagem_harness_cad_backup_v2_0_0';
/** Dados que não puderam ser lidos. Ficam guardados em vez de sobrescritos. */
export const DAMAGED_KEY = 'garagem_harness_cad_dados_com_erro';

export interface PersistedState {
  projects: HarnessProject[];
  activeProjectId: string;
}

export interface LoadResult extends PersistedState {
  notice: string | null;
}

function samples(notice: string | null): LoadResult {
  const moto = createMotoSampleProject();
  return { projects: [moto, createCarSampleProject()], activeProjectId: moto.id, notice };
}

export function loadState(storage: Storage): LoadResult {
  let raw: string | null = null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return samples('O navegador bloqueou o salvamento. Exporte o projeto antes de fechar.');
  }
  if (!raw) return samples(null);

  let saved: unknown[] = [];
  let activeId: unknown;
  let legacy = false;
  try {
    const parsed = JSON.parse(raw) as { projects?: unknown; activeProjectId?: unknown };
    saved = Array.isArray(parsed?.projects) ? parsed.projects : [];
    activeId = parsed?.activeProjectId;
    legacy = saved.some((p) => (p as HarnessProject | null)?.cutAllowanceMm === undefined);
  } catch {
    // Tratado abaixo como nenhum projeto legível.
  }

  const projects = saved.map(normalizeProject).filter((p): p is HarnessProject => p !== null);
  const damaged = projects.length === 0 || projects.length < saved.length;
  try {
    if (damaged) storage.setItem(DAMAGED_KEY, raw);
    else if (legacy && !storage.getItem(LEGACY_BACKUP_KEY)) storage.setItem(LEGACY_BACKUP_KEY, raw);
  } catch {
    // Sem espaço para a cópia: segue com os projetos lidos.
  }

  if (projects.length === 0) {
    return samples(
      'Não foi possível ler os projetos salvos. O app abriu com os exemplos e guardou uma cópia dos dados antigos.'
    );
  }
  return {
    projects,
    activeProjectId: projects.find((p) => p.id === activeId)?.id ?? projects[0].id,
    notice: damaged ? 'Um dos projetos salvos estava danificado e não pôde ser aberto.' : null,
  };
}

export function saveState(storage: Storage, state: PersistedState): boolean {
  try {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ projects: state.projects, activeProjectId: state.activeProjectId })
    );
    return true;
  } catch {
    return false;
  }
}
