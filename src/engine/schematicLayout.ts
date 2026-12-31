import { HarnessNode, HarnessProject, Wire } from '../types/harness';

export const NODE_WIDTH = 230;
export const HEADER_HEIGHT = 42;
export const PIN_ROW_HEIGHT = 26;

export const nodeHeight = (pinCount: number) => HEADER_HEIGHT + pinCount * PIN_ROW_HEIGHT + 10;

/** Área de desenho que sempre contém todas as peças, com espaço para crescer. */
export function canvasSize(project: HarnessProject): { width: number; height: number } {
  return {
    width: Math.max(2400, ...project.nodes.map((n) => n.x + NODE_WIDTH + 600)),
    height: Math.max(1600, ...project.nodes.map((n) => n.y + nodeHeight(n.pins.length) + 500)),
  };
}

/** Só a parte usada do desenho, com uma folga em volta. */
export function contentBox(project: HarnessProject): { x: number; y: number; width: number; height: number } {
  if (project.nodes.length === 0) return { x: 0, y: 0, width: 1100, height: 640 };
  const pad = 60;
  const x = Math.max(0, Math.min(...project.nodes.map((n) => n.x)) - pad);
  const y = Math.max(0, Math.min(...project.nodes.map((n) => n.y)) - pad);
  return {
    x,
    y,
    // A curva dos fios que voltam pelo mesmo lado passa da peça.
    width: Math.max(...project.nodes.map((n) => n.x + NODE_WIDTH)) + pad + 30 - x,
    height: Math.max(...project.nodes.map((n) => n.y + nodeHeight(n.pins.length))) + pad - y,
  };
}

export function pinY(node: HarnessNode, pinId: string): number {
  const index = Math.max(0, node.pins.findIndex((p) => p.id === pinId));
  return node.y + HEADER_HEIGHT + index * PIN_ROW_HEIGHT + PIN_ROW_HEIGHT / 2;
}

/** Curva do fio, saindo pelo lado de cada peça que deixa o caminho mais curto. */
export function wirePath(wire: Wire, from: HarnessNode, to: HarnessNode): string {
  const y1 = pinY(from, wire.fromPinId);
  const y2 = pinY(to, wire.toPinId);
  const overlaps = from.x < to.x + NODE_WIDTH + 40 && to.x < from.x + NODE_WIDTH + 40;

  // Peças uma em cima da outra: sair e entrar pelo mesmo lado evita cruzar as duas.
  const fromRight = overlaps ? true : from.x < to.x;
  const toRight = overlaps ? true : !fromRight;
  const x1 = fromRight ? from.x + NODE_WIDTH : from.x;
  const x2 = toRight ? to.x + NODE_WIDTH : to.x;
  const bend = Math.max(55, overlaps ? 70 : Math.abs(x2 - x1) * 0.45);
  const c1 = x1 + (fromRight ? bend : -bend);
  const c2 = x2 + (toRight ? bend : -bend);
  return `M ${x1} ${y1} C ${c1} ${y1}, ${c2} ${y2}, ${x2} ${y2}`;
}
