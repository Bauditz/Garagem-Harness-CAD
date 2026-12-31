import { HarnessNode } from '../types/harness';
import { templateOf } from './index';
import { MINI_ISO_RELAY, housingOf } from './families';
import { SOURCES, SourceId, Status } from './verified';

export interface CavityLayout {
  wireSide: string[][];
  matingSide: string[][];
  /** board = lida do manual do módulo, sem trava conhecida. generic = posição ilustrativa, só para ver os fios; não serve para montar. */
  source: 'manufacturer' | 'board' | 'user' | 'generic';
  status: Status;
  orientation: string;
  links: Array<{ title: string; url: string }>;
}

const links = (ids: readonly SourceId[]) => [...new Set(ids)].map((id) => SOURCES[id]);

function genericRows(numbers: string[]): string[][] {
  if (numbers.length <= 3) return [numbers];
  const perRow = Math.ceil(numbers.length / 2);
  return [numbers.slice(0, perRow), numbers.slice(perRow)];
}

const samePins = (rows: string[][], node: HarnessNode) => {
  const placed = rows.flat().filter(Boolean).sort();
  const own = node.pins.map((p) => p.number).sort();
  return placed.length === own.length && placed.every((n, i) => n === own[i]);
};

export function cavityLayout(node: HarnessNode): CavityLayout {
  if (node.cavityRows?.length) {
    return {
      wireSide: node.cavityRows,
      matingSide: mirrorRows(node.cavityRows),
      source: 'user',
      status: 'confirmed',
      orientation: 'Posição definida por você.',
      links: [],
    };
  }

  const { face, source } = templateOf(node) ?? {};
  if (face && node.pins.every((p) => face.aside?.includes(p.number) || face.rows.some((r) => r.includes(p.number)))) {
    // Vias sem pino no desenho continuam na vista, apagadas, para a contagem não se perder.
    return {
      wireSide: face.rows,
      matingSide: mirrorRows(face.rows),
      source: 'board',
      status: 'confirmed',
      orientation: face.orientation,
      links: links(source ? [source] : []),
    };
  }

  const housing = housingOf(node);
  if (housing?.wireSide && housing.matingSide && samePins(housing.wireSide.rows, node)) {
    return {
      wireSide: housing.wireSide.rows,
      matingSide: housing.matingSide.rows,
      source: 'manufacturer',
      status: housing.wireSide.status,
      orientation: 'Trava voltada para cima.',
      links: links(housing.wireSide.sources),
    };
  }

  if (node.kind === 'relay') {
    const { wireSide4, wireSide5, matingSide4, matingSide5, sources } = MINI_ISO_RELAY;
    for (const [wireSide, matingSide] of [[wireSide4, matingSide4], [wireSide5, matingSide5]]) {
      if (!samePins(wireSide, node)) continue;
      return {
        wireSide,
        matingSide,
        source: 'manufacturer',
        status: 'confirmed',
        orientation: 'Pino 30 voltado para baixo. O lado dos fios é igual a olhar o relé por baixo.',
        links: links(sources),
      };
    }
  }

  const rows = genericRows(node.pins.map((p) => p.number));
  return {
    wireSide: rows,
    matingSide: mirrorRows(rows),
    source: 'generic',
    status: 'unconfirmed',
    orientation: '',
    links: [],
  };
}

/** Do lado do encaixe tudo aparece espelhado na horizontal. */
export function mirrorRows(rows: string[][]): string[][] {
  const width = Math.max(0, ...rows.map((r) => r.length));
  return rows.map((r) => [...r, ...Array<string>(width - r.length).fill('')].reverse());
}

/** "1 2 3 / 4 5 6" → linhas. Um ponto marca posição sem cavidade. */
export function parseCavityText(value: string): string[][] {
  return value
    .split(/[\n/]/)
    .map((line) => line.trim().split(/\s+/).filter(Boolean).map((c) => (c === '.' ? '' : c)))
    .filter((row) => row.length > 0);
}

export function formatCavityText(rows: string[][]): string {
  return rows.map((r) => r.map((c) => c || '.').join(' ')).join('\n');
}

/** Pinos que ficaram de fora ou números que não existem no conector. */
export function checkCavityRows(rows: string[][], node: HarnessNode): string | null {
  const placed = rows.flat().filter(Boolean);
  const numbers = node.pins.map((p) => p.number);
  const unknown = placed.filter((n) => !numbers.includes(n));
  const missing = numbers.filter((n) => !placed.includes(n));
  const repeated = placed.filter((n, i) => placed.indexOf(n) !== i);
  if (unknown.length) return `Pino que não existe: ${unknown.join(', ')}`;
  if (repeated.length) return `Pino repetido: ${repeated.join(', ')}`;
  if (missing.length) return `Faltou posicionar: ${missing.join(', ')}`;
  return null;
}
