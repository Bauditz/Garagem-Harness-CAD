import { AUTOMOTIVE_COLORS } from '../catalog/colors';
import { CustomColor, HarnessNode, HarnessProject, Wire } from '../types/harness';
import { PinRef, createNode, createWire } from './edit';
import { WIRE_GAUGES } from './electrical';
import { uid } from './ids';

/** Importação de listas coladas do Excel ou abertas de um CSV. */

const plain = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Separa linhas e colunas. Aceita tabulação (Excel), ponto e vírgula ou vírgula, com aspas. */
export function parseTable(content: string): string[][] {
  const text = content.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const firstLine = text.split('\n').find((l) => l.trim()) ?? '';
  const count = (mark: string) => firstLine.split(mark).length - 1;
  const separator = count('\t') ? '\t' : count(';') ? ';' : ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const endRow = () => {
    row.push(cell.trim());
    if (row.some(Boolean)) rows.push(row);
    row = [];
    cell = '';
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell.trim() === '') {
      quoted = true;
      cell = '';
    } else if (c === separator) {
      row.push(cell.trim());
      cell = '';
    } else if (c === '\n') endRow();
    else cell += c;
  }
  endRow();
  return rows;
}

const WIRE_COLUMNS = {
  label: /^(etiqueta|nome|fio|circuito|label|wire)/,
  from: /^(de|origem|from|ponta a)\b/,
  to: /^(para|destino|to|ponta b)\b/,
  gauge: /^(bitola|secao|mm2|mm²|gauge|awg)/,
  color: /^(cor|color|colour)/,
  stripe: /^(listra|faixa|stripe)/,
  length: /^(medida|comprimento|length)/,
  current: /^(corrente|amper|current)/,
} as const;
type WireColumn = keyof typeof WIRE_COLUMNS;

const PIN_COLUMNS = { number: /^(pino|pin|via|n[o°º.]|numero)/, label: /^(funcao|descricao|nome|sinal|function|label|signal)/ } as const;

function mapHeader<K extends string>(row: string[], columns: Record<K, RegExp>): Partial<Record<K, number>> {
  const map: Partial<Record<K, number>> = {};
  row.forEach((cell, i) => {
    for (const key of Object.keys(columns) as K[]) {
      if (map[key] === undefined && columns[key].test(plain(cell))) {
        map[key] = i;
        break;
      }
    }
  });
  return map;
}

const number = (text: string): number | null => {
  const match = /\d+(?:[.,]\d+)?/.exec(text);
  return match ? Number(match[0].replace(',', '.')) : null;
};

/** "0,75", "1.5 mm²", "18 AWG" ou "AWG 18" → bitola da tabela. null = não reconhecida. */
export function parseGauge(text: string, headerIsAwg = false): number | null {
  const value = number(text);
  if (value === null) return null;
  if (headerIsAwg || /awg/i.test(text)) {
    return WIRE_GAUGES.find((g) => g.awg === `${value} AWG`)?.mm2 ?? null;
  }
  return WIRE_GAUGES.find((g) => Math.abs(g.mm2 - value) < 0.01)?.mm2 ?? null;
}

export function parseColor(text: string, favorites: CustomColor[]): CustomColor | null {
  const wanted = plain(text);
  if (!wanted) return null;
  const all = [...AUTOMOTIVE_COLORS, ...favorites];
  const words = (c: CustomColor) => plain(c.name).split(/[\s()]+/).filter(Boolean);
  return (
    all.find((c) => plain(c.name) === wanted) ??
    all.find((c) => words(c)[0] === wanted.split(/[\s/()-]+/)[0]) ??
    all.find((c) => words(c).slice(1).includes(wanted)) ??
    null
  );
}

export interface ImportRow {
  line: number;
  cells: string[];
  from: string;
  to: string;
  status: 'ok' | 'warning' | 'error';
  /** O que o app vai fazer ou por que não consegue. */
  messages: string[];
  values: {
    label?: string;
    gaugeMm2?: number;
    color?: CustomColor;
    stripe?: CustomColor;
    lengthMm?: number;
    currentA?: number;
  };
}

export interface ImportPreview {
  rows: ImportRow[];
  /** Problema que impede ler a lista inteira. */
  problem: string | null;
}

/** "ECU1:13", "ECU1-13" ou "ECU1 13" → peça e pino. Dois-pontos vence, pois o código pode ter hífen. */
function splitRef(text: string): { code: string; pin: string } | null {
  const match = /^(.+?)\s*:\s*(\S.*)$/.exec(text) ?? /^(.+?)[\s-]+(\S+)$/.exec(text);
  return match ? { code: match[1].trim(), pin: match[2].trim() } : null;
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function previewWireImport(project: HarnessProject, content: string): ImportPreview {
  const table = parseTable(content);
  if (table.length === 0) return { rows: [], problem: null };
  const header = mapHeader<WireColumn>(table[0], WIRE_COLUMNS);
  const hasHeader = header.from !== undefined && header.to !== undefined;
  // Sem cabeçalho, vale a ordem De, Para, Bitola, Cor.
  const columns: Partial<Record<WireColumn, number>> = hasHeader ? header : { from: 0, to: 1, gauge: 2, color: 3 };
  if (!hasHeader && !(splitRef(table[0][0] ?? '') && splitRef(table[0][1] ?? ''))) {
    return {
      rows: [],
      problem: 'Não achei as colunas De e Para. Ponha os títulos na primeira linha e escreva cada ponta como ECU1:13.',
    };
  }
  const awgHeader = hasHeader && header.gauge !== undefined && /awg/i.test(table[0][header.gauge]);
  const seen = new Set<string>();

  const rows = table.slice(hasHeader ? 1 : 0).map((cells, i): ImportRow => {
    const cell = (key: WireColumn) => (columns[key] === undefined ? '' : (cells[columns[key]!] ?? ''));
    const errors: string[] = [];
    const notes: string[] = [];
    const values: ImportRow['values'] = {};
    const [from, to] = [cell('from'), cell('to')];
    const ends = [splitRef(from), splitRef(to)];

    if (!ends[0] || !ends[1]) {
      errors.push(`Escreva a ponta ${ends[0] ? 'Para' : 'De'} como peça:pino, por exemplo ECU1:13`);
    } else {
      const [a, b] = ends as Array<{ code: string; pin: string }>;
      for (const end of [a, b]) {
        const node = project.nodes.find((n) => same(n.code, end.code));
        if (!node) notes.push(`Cria a peça ${end.code}`);
        else if (!node.pins.some((p) => same(p.number, end.pin))) notes.push(`Cria o pino ${end.pin} em ${node.code}`);
      }
      const keys = [a, b].map((e) => `${e.code}:${e.pin}`.toLowerCase());
      if (keys[0] === keys[1]) errors.push('As duas pontas são o mesmo pino');
      const key = keys.sort().join('|');
      if (seen.has(key)) errors.push('Linha repetida');
      seen.add(key);
      if (wireBetween(project, a, b)) errors.push('Este fio já existe no projeto');
    }

    if (cell('label')) values.label = cell('label');
    if (cell('gauge')) {
      const mm2 = parseGauge(cell('gauge'), awgHeader);
      if (mm2) values.gaugeMm2 = mm2;
      else notes.push(`Bitola "${cell('gauge')}" não está na tabela: o app escolhe`);
    }
    for (const key of ['color', 'stripe'] as const) {
      const text = cell(key);
      if (!text || /^liso$/i.test(text)) continue;
      // "Vermelho/Preto" traz a listra junto.
      const [first, second] = key === 'color' ? text.split(/\s*\/\s*/) : [text];
      const color = parseColor(first, project.favoriteColors);
      if (color) values[key] = color;
      else notes.push(`Cor "${first}" não reconhecida`);
      const extra = second && parseColor(second, project.favoriteColors);
      if (extra) values.stripe = extra;
    }
    const length = number(cell('length'));
    if (length) values.lengthMm = length;
    const current = number(cell('current'));
    if (current !== null) values.currentA = current;

    return {
      line: i + (hasHeader ? 2 : 1),
      cells,
      from,
      to,
      status: errors.length ? 'error' : notes.length ? 'warning' : 'ok',
      messages: errors.length ? errors : notes,
      values,
    };
  });
  return { rows, problem: null };
}

function wireBetween(project: HarnessProject, a: { code: string; pin: string }, b: { code: string; pin: string }) {
  const at = (nodeId: string, pinId: string, end: { code: string; pin: string }) => {
    const node = project.nodes.find((n) => n.id === nodeId);
    return Boolean(node && same(node.code, end.code) && node.pins.some((p) => p.id === pinId && same(p.number, end.pin)));
  };
  return project.wires.some(
    (w) =>
      (at(w.fromNodeId, w.fromPinId, a) && at(w.toNodeId, w.toPinId, b)) ||
      (at(w.fromNodeId, w.fromPinId, b) && at(w.toNodeId, w.toPinId, a))
  );
}

/** Aplica as linhas escolhidas, criando as peças e os pinos que faltarem. */
export function importWires(project: HarnessProject, rows: ImportRow[]): HarnessProject {
  let next = project;
  const place = (text: string): PinRef => {
    const { code, pin } = splitRef(text)!;
    let node = next.nodes.find((n) => same(n.code, code));
    if (!node) {
      const created: HarnessNode = {
        ...createNode(next, {
          templateId: '',
          category: 'conectores',
          codePrefix: code,
          name: code,
          kind: 'connector',
          connectorFamily: '',
          partNumber: '',
          // Reserva a altura que a peça terá no fim da importação.
          pins: [...new Set(rows.flatMap((r) => [r.from, r.to]).map(splitRef).filter((r) => r && same(r.code, code)).map((r) => r!.pin))].map(
            (n) => ({ number: n, label: `Pino ${n}` })
          ),
        }),
        code,
      };
      delete created.templateId;
      node = created;
      next = { ...next, nodes: [...next.nodes, created] };
    }
    const existing = node.pins.find((p) => same(p.number, pin));
    if (existing) return { nodeId: node.id, pinId: existing.id };
    const added = { id: uid('pin'), number: pin, label: `Pino ${pin}` };
    const nodeId = node.id;
    next = { ...next, nodes: next.nodes.map((n) => (n.id === nodeId ? { ...n, pins: [...n.pins, added] } : n)) };
    return { nodeId, pinId: added.id };
  };

  for (const row of rows) {
    if (row.status === 'error') continue;
    const [from, to] = [place(row.from), place(row.to)];
    const wire = createWire(next, from, to);
    if (!wire) continue;
    const { label, gaugeMm2, color, stripe, lengthMm, currentA } = row.values;
    const patch: Partial<Wire> = {
      ...(label ? { label } : {}),
      ...(gaugeMm2 ? { gaugeMm2 } : {}),
      ...(color ? { baseColor: color.hex, baseColorName: color.name } : {}),
      ...(stripe ? { stripeColor: stripe.hex, stripeColorName: stripe.name } : {}),
      ...(lengthMm ? { lengthMm } : {}),
      ...(currentA !== undefined ? { expectedCurrentA: currentA } : {}),
    };
    next = { ...next, wires: [...next.wires, { ...wire, ...patch }] };
  }
  return next;
}

export interface PinImport {
  pins: Array<{ number: string; label: string }>;
  problem: string | null;
}

/** Pinagem de um manual: número do pino e função, uma por linha. */
export function parsePinList(content: string): PinImport {
  const table = parseTable(content);
  if (table.length === 0) return { pins: [], problem: null };
  const header = mapHeader(table[0], PIN_COLUMNS);
  const hasHeader = header.number !== undefined && header.label !== undefined;
  const [n, l] = hasHeader ? [header.number!, header.label!] : [0, 1];
  const pins = table
    .slice(hasHeader ? 1 : 0)
    .map((r) => ({ number: r[n] ?? '', label: r[l] || `Pino ${r[n]}` }))
    .filter((p) => p.number);
  const numbers = pins.map((p) => p.number.toLowerCase());
  const repeated = numbers.find((x, i) => numbers.indexOf(x) !== i);
  if (table.every((r) => r.length < 2)) {
    return { pins: [], problem: 'Use duas colunas: o número do pino e a função dele.' };
  }
  return repeated ? { pins, problem: `O pino ${repeated} aparece mais de uma vez.` } : { pins, problem: null };
}

/** Põe a pinagem em uma peça: atualiza os pinos que já existem e acrescenta os que faltam. */
export function applyPinList(node: HarnessNode, pins: PinImport['pins']): HarnessNode {
  const next = node.pins.map((p) => {
    const found = pins.find((x) => same(x.number, p.number));
    return found ? { ...p, label: found.label } : p;
  });
  const added = pins
    .filter((x) => !node.pins.some((p) => same(p.number, x.number)))
    .map((x) => ({ ...x, id: uid('pin') }));
  return { ...node, pins: [...next, ...added] };
}
