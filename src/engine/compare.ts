import { CIRCUIT_TYPE_LABELS } from '../catalog/colors';
import { decimal } from '../format';
import { HarnessNode, HarnessProject, Wire } from '../types/harness';

export interface Change {
  kind: 'added' | 'removed' | 'changed';
  group: 'Peças' | 'Pinos e fusíveis' | 'Fios' | 'Ramos';
  /** O que mudou, com o código da peça ou a etiqueta do fio. */
  subject: string;
  details: string[];
}

type Side = Omit<HarnessProject, 'snapshots'>;

function difference(name: string, before: string, after: string): string[] {
  return before === after ? [] : [`${name}: ${before || 'vazio'} → ${after || 'vazio'}`];
}

const colorOf = (w: Wire) => [w.baseColorName, w.stripeColorName].filter(Boolean).join(' / ');

const shield = (w: Wire) =>
  w.shielded ? { none: 'sim, malha solta', from: 'sim, terra na origem', to: 'sim, terra no destino', both: 'sim, terra nas duas pontas' }[w.shieldGround ?? 'none'] : 'não';

/** O que mudou de um projeto para o outro. Só o que altera a montagem: posição na tela não conta. */
export function compareProjects(before: Side, after: Side): Change[] {
  const changes: Change[] = [];

  const both = <T extends { id: string }>(
    a: T[],
    b: T[],
    group: Change['group'],
    subject: (item: T, side: Side) => string,
    details: (x: T, y: T) => string[]
  ) => {
    const old = new Map(a.map((i) => [i.id, i]));
    const now = new Map(b.map((i) => [i.id, i]));
    for (const item of b) {
      const previous = old.get(item.id);
      if (!previous) changes.push({ kind: 'added', group, subject: subject(item, after), details: [] });
      else {
        const list = details(previous, item);
        if (list.length > 0) changes.push({ kind: 'changed', group, subject: subject(item, after), details: list });
      }
    }
    for (const item of a) {
      if (!now.has(item.id)) changes.push({ kind: 'removed', group, subject: subject(item, before), details: [] });
    }
  };

  const nodeName = (n: HarnessNode) => `${n.code}, ${n.name}`;
  both(before.nodes, after.nodes, 'Peças', nodeName, (x, y) => [
    ...difference('Código', x.code, y.code),
    ...difference('Nome', x.name, y.name),
    ...difference('Conector', x.connectorFamily ?? '', y.connectorFamily ?? ''),
    ...difference('Part number', x.partNumber ?? '', y.partNumber ?? ''),
  ]);

  const fuse = (a: number | undefined) => (a ? `${decimal(a)} A` : 'sem fusível');
  for (const node of after.nodes) {
    const previous = before.nodes.find((n) => n.id === node.id);
    if (!previous) continue;
    both(previous.pins, node.pins, 'Pinos e fusíveis', (p) => `${node.code}:${p.number}`, (x, y) => [
      ...difference('Número', x.number, y.number),
      ...difference('Função', x.label, y.label),
      ...difference('Fusível', fuse(x.fuseA), fuse(y.fuseA)),
    ]);
  }

  const branchName = (side: Side, id: string) => side.branches.find((b) => b.id === id)?.name ?? 'Sem ramo';
  const route = (w: Wire, side: Side) => {
    const ref = (nodeId: string, pinId: string) => {
      const node = side.nodes.find((n) => n.id === nodeId);
      return `${node?.code ?? '?'}:${node?.pins.find((p) => p.id === pinId)?.number ?? '?'}`;
    };
    return `${ref(w.fromNodeId, w.fromPinId)} → ${ref(w.toNodeId, w.toPinId)}`;
  };
  const ends = (w: Wire) => [w.fromNodeId, w.fromPinId, w.toNodeId, w.toPinId].join();
  both(before.wires, after.wires, 'Fios', (w, side) => `${w.label} (${route(w, side)})`, (x, y) => [
    ...difference('Etiqueta', x.label, y.label),
    // Renomear a peça já aparece em Peças: aqui só conta trocar de pino.
    ...(ends(x) === ends(y) ? [] : difference('Ligação', route(x, before), route(y, after))),
    ...difference('Bitola', `${decimal(x.gaugeMm2, 2)} mm²`, `${decimal(y.gaugeMm2, 2)} mm²`),
    ...difference('Capa', x.insulation.toUpperCase(), y.insulation.toUpperCase()),
    ...difference('Cor', colorOf(x), colorOf(y)),
    ...difference('Medida', `${x.lengthMm} mm`, `${y.lengthMm} mm`),
    ...difference('Corrente', `${decimal(x.expectedCurrentA, 2)} A`, `${decimal(y.expectedCurrentA, 2)} A`),
    ...difference('Função', CIRCUIT_TYPE_LABELS[x.circuitType].label, CIRCUIT_TYPE_LABELS[y.circuitType].label),
    ...(x.branchId === y.branchId ? [] : difference('Ramo', branchName(before, x.branchId), branchName(after, y.branchId))),
    ...difference('Blindado', shield(x), shield(y)),
    ...difference('Par trançado', x.twistedPairGroup ? 'sim' : 'não', y.twistedPairGroup ? 'sim' : 'não'),
    ...difference('Anéis', (x.rings ?? []).map((r) => r.name).join(', '), (y.rings ?? []).map((r) => r.name).join(', ')),
  ]);

  both(before.branches, after.branches, 'Ramos', (b) => b.name, (x, y) => [
    ...difference('Nome', x.name, y.name),
    ...difference('Comprimento', `${x.lengthMm} mm`, `${y.lengthMm} mm`),
    ...difference('Revestimento', x.sleeving, y.sleeving),
  ]);
  return changes;
}
