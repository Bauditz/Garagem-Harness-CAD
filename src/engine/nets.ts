import { HarnessNode, HarnessProject, Pin } from '../types/harness';

export interface NetEnd {
  node: HarnessNode;
  pin: Pin;
}

/** Um circuito: tudo o que está eletricamente junto por fios e emendas. */
export interface Net {
  id: string;
  wireIds: string[];
  /** Pontas acessíveis ao multímetro. Emendas ficam de fora, pois somem no termo-retrátil. */
  ends: NetEnd[];
}

export function buildNets(project: HarnessProject): Net[] {
  const parent = new Map<string, string>();
  const find = (key: string): string => {
    const up = parent.get(key);
    if (up === undefined) {
      parent.set(key, key);
      return key;
    }
    if (up === key) return key;
    const root = find(up);
    parent.set(key, root);
    return root;
  };
  const splices = new Set(project.nodes.filter((n) => n.kind === 'splice').map((n) => n.id));
  // Todos os pinos de uma emenda são o mesmo ponto.
  const keyOf = (nodeId: string, pinId: string) =>
    splices.has(nodeId) ? nodeId : `${nodeId}\u0000${pinId}`;

  for (const w of project.wires) {
    parent.set(find(keyOf(w.fromNodeId, w.fromPinId)), find(keyOf(w.toNodeId, w.toPinId)));
  }

  const nets = new Map<string, Net>();
  for (const w of project.wires) {
    const root = find(keyOf(w.fromNodeId, w.fromPinId));
    const net = nets.get(root) ?? { id: root, wireIds: [], ends: [] };
    net.wireIds.push(w.id);
    nets.set(root, net);
  }
  for (const node of project.nodes) {
    if (node.kind === 'splice') continue;
    for (const pin of node.pins) {
      const key = keyOf(node.id, pin.id);
      if (parent.has(key)) nets.get(find(key))?.ends.push({ node, pin });
    }
  }
  return [...nets.values()];
}

/** Fios que acendem junto com `wireId`. */
export function wiresInSameNet(project: HarnessProject, wireId: string): Set<string> {
  const net = buildNets(project).find((n) => n.wireIds.includes(wireId));
  return new Set(net?.wireIds ?? [wireId]);
}
