import { analyzeHarness } from '../engine/analysis';
import { buildBom } from '../engine/bom';
import { runDrc } from '../engine/drc';
import { buildTestPlan } from '../engine/testPlan';
import { HarnessProject } from '../types/harness';
import { useHarnessStore } from './useHarnessStore';

/** Guarda o resultado enquanto o projeto for o mesmo objeto; editar cria um objeto novo. */
function oncePerProject<T>(compute: (project: HarnessProject) => T) {
  const cache = new WeakMap<HarnessProject, { value: T }>();
  return (project: HarnessProject): T => {
    let hit = cache.get(project);
    if (!hit) {
      hit = { value: compute(project) };
      cache.set(project, hit);
    }
    return hit.value;
  };
}

export const getAnalysis = oncePerProject(analyzeHarness);
export const getIssues = oncePerProject(runDrc);
export const getBom = oncePerProject((p) => buildBom(p, getAnalysis(p)));
export const getTestPlan = oncePerProject(buildTestPlan);

export const useProject = () => useHarnessStore((s) => s.getActiveProject());
