import { HarnessProject } from '../types/harness';
import { Net, NetEnd, buildNets } from './nets';

export interface TestStep {
  key: string;
  a: string;
  b: string;
  /** O que a medição confirma, em linguagem comum. */
  note: string;
}

export interface TestPlan {
  mustBeep: TestStep[];
  mustNotBeep: TestStep[];
}

const ref = (end: NetEnd) => `${end.node.code}:${end.pin.number}`;
const stepKey = (kind: string, a: NetEnd, b: NetEnd) =>
  `${kind}|${a.node.id}/${a.pin.id}|${b.node.id}/${b.pin.id}`;

function groundNets(nets: Net[]): Net[] {
  return nets.filter((n) => n.ends.some((e) => e.pin.role === 'ground'));
}

/**
 * Roteiro de medição com a bateria desligada e os módulos desconectados:
 * o que precisa apitar (o fio está inteiro) e o que não pode apitar (não há curto).
 */
export function buildTestPlan(project: HarnessProject): TestPlan {
  const nets = buildNets(project);
  const mustBeep: TestStep[] = [];
  const mustNotBeep: TestStep[] = [];

  for (const net of nets) {
    const [first, ...others] = net.ends;
    for (const other of others) {
      mustBeep.push({
        key: stepKey('beep', first, other),
        a: ref(first),
        b: ref(other),
        note: `${first.pin.label} até ${other.pin.label}`,
      });
    }
  }

  const netOfPin = new Map<string, Net>();
  for (const net of nets) for (const e of net.ends) netOfPin.set(`${e.node.id}/${e.pin.id}`, net);

  for (const node of project.nodes) {
    if (node.kind === 'splice') continue;
    const used = node.pins.filter((p) => netOfPin.has(`${node.id}/${p.id}`));
    for (let i = 1; i < used.length; i++) {
      const a = { node, pin: used[i - 1] };
      const b = { node, pin: used[i] };
      if (netOfPin.get(`${node.id}/${a.pin.id}`) === netOfPin.get(`${node.id}/${b.pin.id}`)) continue;
      mustNotBeep.push({
        key: stepKey('short', a, b),
        a: ref(a),
        b: ref(b),
        note: `Pinos vizinhos de ${node.name}`,
      });
    }
  }

  // Todo positivo contra o terra: é o curto que derrete fio.
  const ground = groundNets(nets)[0]?.ends.find((e) => e.pin.role === 'ground');
  if (ground) {
    for (const net of nets) {
      const positive = net.ends.find((e) => e.pin.role === 'power');
      if (!positive || net.ends.some((e) => e.pin.role === 'ground')) continue;
      const step = {
        key: stepKey('short', positive, ground),
        a: ref(positive),
        b: ref(ground),
        note: `${positive.pin.label} contra o terra`,
      };
      const repeated = mustNotBeep.some(
        (s) => (s.a === step.a && s.b === step.b) || (s.a === step.b && s.b === step.a)
      );
      if (!repeated) mustNotBeep.push(step);
    }
  }

  return { mustBeep, mustNotBeep };
}
