import { HarnessBranch } from '../types/harness';

/** Gabarito em tamanho real. Todas as medidas em milímetros. */

export interface Point {
  x: number;
  y: number;
}

export interface PlacedBranch {
  branch: HarnessBranch;
  parent: HarnessBranch | null;
  attachMm: number;
  angleDeg: number;
  start: Point;
  end: Point;
}

const rad = (deg: number) => (deg * Math.PI) / 180;

/** De qual ramo este sai. Sem escolha da pessoa, todos saem do primeiro. */
export function parentOf(branch: HarnessBranch, branches: HarnessBranch[]): HarnessBranch | null {
  const chosen = (b: HarnessBranch) =>
    b.parentId === ''
      ? undefined
      : (branches.find((x) => x.id === b.parentId && x.id !== b.id) ?? (b === branches[0] ? undefined : branches[0]));
  const parent = chosen(branch);
  // Ramos que apontam um para o outro em círculo não têm onde começar.
  const seen = new Set([branch.id]);
  for (let up = parent; up; up = chosen(up)) {
    if (seen.has(up.id)) return null;
    seen.add(up.id);
  }
  return parent ?? null;
}

export function layoutFormboard(branches: HarnessBranch[]): PlacedBranch[] {
  const parents = new Map(branches.map((b) => [b.id, parentOf(b, branches)]));
  const placed = new Map<string, PlacedBranch & { heading: number }>();
  let separate = 0;

  const place = (branch: HarnessBranch): PlacedBranch & { heading: number } => {
    const done = placed.get(branch.id);
    if (done) return done;
    const parentBranch = parents.get(branch.id) ?? null;
    let start: Point = { x: 0, y: 0 };
    let heading = branch.angleDeg ?? 0;
    let attachMm = 0;
    let angleDeg = branch.angleDeg ?? 0;
    if (parentBranch) {
      const parent = place(parentBranch);
      const siblings = branches.filter((b) => parents.get(b.id)?.id === parentBranch.id);
      const index = siblings.indexOf(branch);
      // Sugestão inicial: saídas espalhadas, alternando os lados.
      attachMm = Math.min(
        branch.attachMm ?? Math.round((parentBranch.lengthMm * (index + 1)) / siblings.length),
        parentBranch.lengthMm
      );
      angleDeg = branch.angleDeg ?? (index % 2 === 0 ? 35 : -35);
      heading = parent.heading + angleDeg;
      const dir = rad(parent.heading);
      start = { x: parent.start.x + Math.cos(dir) * attachMm, y: parent.start.y + Math.sin(dir) * attachMm };
    } else {
      start = { x: 0, y: separate++ * 120 };
    }
    const result = {
      branch,
      parent: parentBranch,
      attachMm,
      angleDeg,
      heading,
      start,
      end: {
        x: start.x + Math.cos(rad(heading)) * branch.lengthMm,
        y: start.y + Math.sin(rad(heading)) * branch.lengthMm,
      },
    };
    placed.set(branch.id, result);
    return result;
  };
  return branches.map(place);
}

export interface BoardBounds extends Point {
  width: number;
  height: number;
}

/** Folga em volta do desenho, para nomes e conectores. */
const PADDING = 45;

export function boardBounds(placed: PlacedBranch[]): BoardBounds {
  const xs = placed.flatMap((p) => [p.start.x, p.end.x]);
  const ys = placed.flatMap((p) => [p.start.y, p.end.y]);
  const x = Math.min(...xs) - PADDING;
  const y = Math.min(...ys) - PADDING;
  return { x, y, width: Math.max(...xs) + PADDING - x, height: Math.max(...ys) + PADDING - y };
}

export const A4 = { portrait: { width: 210, height: 297 }, landscape: { width: 297, height: 210 } };
export type Orientation = keyof typeof A4;
/** Borda que as impressoras comuns não alcançam. */
export const PAGE_MARGIN = 10;
/** Faixa repetida em folhas vizinhas, para colar uma sobre a outra. */
export const PAGE_OVERLAP = 10;

export interface SheetPage {
  name: string;
  column: number;
  row: number;
  /** Área do desenho que cabe nesta folha. */
  view: BoardBounds;
}

export interface SheetPlan {
  orientation: Orientation;
  columns: number;
  rows: number;
  pages: SheetPage[];
}

/** A linha passa pelo retângulo? Usado para não gastar papel com folha em branco. */
function crosses(a: Point, b: Point, box: BoardBounds): boolean {
  let [t0, t1] = [0, 1];
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  for (const [p, q] of [
    [-dx, a.x - box.x],
    [dx, box.x + box.width - a.x],
    [-dy, a.y - box.y],
    [dy, box.y + box.height - a.y],
  ]) {
    if (p === 0) {
      if (q < 0) return false;
    } else if (p < 0) t0 = Math.max(t0, q / p);
    else t1 = Math.min(t1, q / p);
  }
  return t0 <= t1;
}

function tile(placed: PlacedBranch[], orientation: Orientation): SheetPlan {
  const bounds = boardBounds(placed);
  const usable = {
    width: A4[orientation].width - 2 * PAGE_MARGIN,
    height: A4[orientation].height - 2 * PAGE_MARGIN,
  };
  const step = { x: usable.width - PAGE_OVERLAP, y: usable.height - PAGE_OVERLAP };
  const columns = Math.max(1, Math.ceil((bounds.width - PAGE_OVERLAP) / step.x));
  const rows = Math.max(1, Math.ceil((bounds.height - PAGE_OVERLAP) / step.y));
  const pages: SheetPage[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const view = { x: bounds.x + column * step.x, y: bounds.y + row * step.y, ...usable };
      if (placed.some((p) => crosses(p.start, p.end, view))) {
        pages.push({ name: `${columnName(row)}${column + 1}`, column, row, view });
      }
    }
  }
  return { orientation, columns, rows, pages };
}

/** 0 → A, 25 → Z, 26 → AA. */
function columnName(index: number): string {
  return (index >= 26 ? columnName(Math.floor(index / 26) - 1) : '') + String.fromCharCode(65 + (index % 26));
}

/** Divide o gabarito em folhas A4, na orientação que gasta menos papel. */
export function planSheets(placed: PlacedBranch[]): SheetPlan {
  const [a, b] = (['landscape', 'portrait'] as const).map((o) => tile(placed, o));
  return b.pages.length < a.pages.length ? b : a;
}
