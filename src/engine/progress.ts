import { HarnessProject } from '../types/harness';

/** Quanto da montagem já foi marcado, de 0 a 100. */
export function benchProgress(project: HarnessProject): number {
  const marks = [
    ...project.wires.flatMap((w) => Object.values(w.bench)),
    ...project.branches
      .filter((b) => project.wires.some((w) => w.branchId === b.id))
      .flatMap((b) => Object.values(b.bench)),
  ];
  return marks.length ? Math.round((marks.filter(Boolean).length / marks.length) * 100) : 0;
}
