import { CircuitType, HarnessNode, HarnessProject, Pin, Wire } from '../types/harness';
import { templateOf } from '../catalog';
import { calculateCircuitSizing, getWireGaugeSpec } from './electrical';

/** Queda de tensão máxima aceita em um fio antes de o app avisar. */
export const MAX_WIRE_DROP_PCT = 3;

export function wireAmpacityA(wire: Wire): number {
  return getWireGaugeSpec(wire.gaugeMm2).maxCurrentA[wire.insulation];
}

/** Contatos de relé por onde a corrente da carga passa (bobina 85/86 fica de fora). */
const RELAY_CONTACTS = new Set(['30', '87', '87a', '87b']);

/** Pinos do mesmo componente que ficam no mesmo circuito de potência que `pinId`. */
function joinedPins(node: HarnessNode, pinId: string): string[] {
  if (node.kind === 'splice') return node.pins.map((p) => p.id);
  // A bateria é fonte: o fusível de um fio não protege os outros que saem dela.
  if (node.kind === 'battery') return [];
  if (node.kind === 'relay') {
    const pin = node.pins.find((p) => p.id === pinId);
    if (pin && RELAY_CONTACTS.has(pin.number.toLowerCase())) {
      return node.pins.filter((p) => RELAY_CONTACTS.has(p.number.toLowerCase())).map((p) => p.id);
    }
  }
  return reachablePins(node, pinId);
}

/** Pinos que a peça consegue unir por dentro, em qualquer posição das suas chaves. */
function reachablePins(node: HarnessNode, pinId: string): string[] {
  const tpl = templateOf(node);
  const joins = [
    ...(tpl?.joins ?? []),
    ...(tpl?.controls ?? []).flatMap((c) => c.positions.flatMap((p) => p.joins)),
  ];
  const idOf = (number: string) => node.pins.find((p) => p.number === number)?.id;
  const found = new Set([pinId]);
  let size = 0;
  while (size !== found.size) {
    size = found.size;
    for (const [a, b] of joins) {
      const [x, y] = [idOf(a), idOf(b)];
      if (!x || !y) continue;
      if (found.has(x)) found.add(y);
      if (found.has(y)) found.add(x);
    }
  }
  return [...found];
}

/**
 * Para cada fio, o MENOR fusível que o protege, seguindo emendas e contatos de relé.
 * Um fio fino depois de uma emenda continua dependendo do fusível lá do começo.
 */
export function mapProtectingFuses(
  project: HarnessProject,
  nodeById: Map<string, HarnessNode>
): Map<string, { fuseA: number; label: string }> {
  const wiresByPin = new Map<string, Wire[]>();
  const pinKey = (nodeId: string, pinId: string) => `${nodeId}\u0000${pinId}`;
  for (const w of project.wires) {
    for (const key of [pinKey(w.fromNodeId, w.fromPinId), pinKey(w.toNodeId, w.toPinId)]) {
      wiresByPin.set(key, [...(wiresByPin.get(key) ?? []), w]);
    }
  }

  const result = new Map<string, { fuseA: number; label: string }>();

  for (const box of project.nodes.filter((n) => n.kind === 'fusebox')) {
    for (const fusePin of box.pins) {
      if (!fusePin.fuseA) continue;
      const queue: Array<{ nodeId: string; pinId: string }> = [
        { nodeId: box.id, pinId: fusePin.id },
      ];
      const seen = new Set<string>();
      while (queue.length > 0) {
        const { nodeId, pinId } = queue.shift()!;
        const node = nodeById.get(nodeId);
        if (!node) continue;
        for (const pid of joinedPins(node, pinId)) {
          for (const w of wiresByPin.get(pinKey(nodeId, pid)) ?? []) {
            if (seen.has(w.id)) continue;
            seen.add(w.id);
            const current = result.get(w.id);
            if (!current || fusePin.fuseA < current.fuseA) {
              result.set(w.id, { fuseA: fusePin.fuseA, label: `${box.code}:${fusePin.number}` });
            }
            const cameFromStart = w.fromNodeId === nodeId && w.fromPinId === pid;
            queue.push(
              cameFromStart
                ? { nodeId: w.toNodeId, pinId: w.toPinId }
                : { nodeId: w.fromNodeId, pinId: w.fromPinId }
            );
          }
        }
      }
    }
  }
  return result;
}

/** Menor bitola que atende a corrente, a queda de tensão e o fusível do próprio fio. */
export function suggestGaugeMm2(
  wire: Wire,
  systemVoltage: number,
  protectingFuseA = 0
): number | null {
  const res = calculateCircuitSizing({
    voltageV: systemVoltage,
    // A bitola também precisa aguentar o fusível, que já embute a folga de 25%.
    currentA: Math.max(wire.expectedCurrentA, 0.01),
    lengthM: wire.lengthMm / 1000,
    roundTrip: false,
    maxDropPct: MAX_WIRE_DROP_PCT,
    insulation: wire.insulation,
  });
  if (!res.ok) return null;
  if (res.maxSafeFuseForWireA >= protectingFuseA) return res.recommendedGauge.mm2;
  const forFuse = calculateCircuitSizing({
    voltageV: systemVoltage,
    currentA: protectingFuseA / 1.25,
    lengthM: 0,
    roundTrip: false,
    maxDropPct: MAX_WIRE_DROP_PCT,
    insulation: wire.insulation,
  });
  return forFuse.ok ? forFuse.recommendedGauge.mm2 : null;
}

/** Função do circuito de um fio novo, deduzida dos pinos e do que já está ligado na emenda. */
export function inferCircuitType(
  project: HarnessProject,
  a: { node: HarnessNode; pin: Pin },
  b: { node: HarnessNode; pin: Pin }
): CircuitType {
  for (const end of [a, b]) {
    if (end.node.kind !== 'splice' && end.pin.role) return end.pin.role;
  }
  for (const end of [a, b]) {
    if (end.node.kind !== 'splice') continue;
    const neighbour = project.wires.find(
      (w) => w.fromNodeId === end.node.id || w.toNodeId === end.node.id
    );
    if (neighbour) return neighbour.circuitType;
  }
  return a.pin.role ?? b.pin.role ?? 'signal';
}
