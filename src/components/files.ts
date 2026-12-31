import { backupJson, downloadTextFile, projectJson, safeFileName } from '../engine/exporters';
import { parseProjectsFile } from '../engine/project';
import { useHarnessStore } from '../store/useHarnessStore';
import { useLibraryStore } from '../store/useLibraryStore';
import { useUiStore } from '../store/useUiStore';

export function exportProject() {
  const { getActiveProject, projects } = useHarnessStore.getState();
  const project = getActiveProject();
  downloadTextFile(`chicote-${safeFileName(project.name)}.json`, projectJson(project), 'application/json');
  if (projects.length === 1) useUiStore.getState().markBackup();
}

export function exportAllProjects() {
  const day = new Date().toLocaleDateString('sv');
  downloadTextFile(
    `backup-garagem-harness-${day}.json`,
    backupJson(useHarnessStore.getState().projects, useLibraryStore.getState().parts),
    'application/json'
  );
  useUiStore.getState().markBackup();
}

/** Peças guardadas que vieram junto no backup. */
function customPartsIn(content: string): unknown {
  return (JSON.parse(content.replace(/^\uFEFF/, '')) as { customParts?: unknown }).customParts;
}

export async function importProjectFile(file: File): Promise<boolean> {
  const { toast, resetVisit } = useUiStore.getState();
  const content = await file.text();
  const projects = parseProjectsFile(content);
  if (projects.length === 0) {
    toast('Este arquivo não é um projeto do GaragemHarness.', { tone: 'error' });
    return false;
  }
  useHarnessStore.getState().importProjects(projects);
  resetVisit();
  useLibraryStore.getState().mergeParts(customPartsIn(content));
  toast(projects.length === 1 ? `"${projects[0].name}" importado.` : `${projects.length} projetos importados.`);
  return true;
}
