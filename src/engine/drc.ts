import { decimal } from '../format';
import { templatePinOf } from '../catalog';
import { familyOf, terminalRange } from '../catalog/families';
import { DrcFix, DrcIssue, HarnessNode, HarnessProject, Wire } from '../types/harness';
import {
  MAX_WIRE_DROP_PCT,
  mapProtectingFuses,
  suggestGaugeMm2,
  wireAmpacityA,
} from './circuits';
import { calculateVoltageDropV } from './electrical';
import { hasOldFt450Pinout } from './legacy';

/** Textos que ensinam. Cada regra tem um nome comum, o motivo e o caminho para resolver. */
const RULES = {
  WIRE_ORPHAN: {
    severity: 'error',
    title: 'Fio solto',
    why: 'O fio aponta para um conector ou pino que não existe mais, então não dá para montá-lo.',
    howTo: 'Apague o fio e ligue de novo os dois pinos corretos no esquemático.',
  },
  SELF_LOOP: {
    severity: 'error',
    title: 'Fio ligado nele mesmo',
    why: 'As duas pontas estão no mesmo pino, então o fio não leva corrente a lugar nenhum.',
    howTo: 'Apague o fio e escolha dois pinos diferentes.',
  },
  SHORT_CIRCUIT: {
    severity: 'error',
    title: 'Curto-circuito',
    why: 'Positivo ligado direto no terra, sem nenhuma carga no meio, derrete o fio em segundos e pode causar incêndio.',
    howTo: 'Confira os dois pinos. Entre o positivo e o terra sempre precisa haver uma carga, como lâmpada, bomba ou módulo.',
  },
  UNDER_GAUGE: {
    severity: 'error',
    title: 'Fio fino demais',
    why: 'A corrente passa do que o fio aguenta. Ele esquenta, a capa derrete e pode encostar em outro fio.',
    howTo: 'Use uma bitola maior ou divida a carga em dois circuitos.',
  },
  TIGHT_AMPACITY: {
    severity: 'warning',
    title: 'Fio no limite',
    why: 'Dentro do feixe o calor não escapa bem. Trabalhar perto do limite envelhece a capa do fio.',
    howTo: 'Suba uma bitola para ficar com pelo menos 20% de folga.',
  },
  FUSE_OVER_WIRE: {
    severity: 'error',
    title: 'Fusível maior que o fio',
    why: 'O fusível existe para proteger o fio. Se ele aguenta mais que o fio, quem queima primeiro é o fio.',
    howTo: 'Troque por um fusível menor ou use um fio mais grosso.',
  },
  FUSE_TOO_SMALL: {
    severity: 'warning',
    title: 'Fusível apertado',
    why: 'Com a carga perto do valor do fusível, ele cansa e queima em uso normal.',
    howTo: 'Escolha um fusível com cerca de 25% de folga, sem passar do limite do fio.',
  },
  UNFUSED_BATTERY: {
    severity: 'warning',
    title: 'Bateria sem fusível',
    why: 'A bateria entrega centenas de ampères em um curto. Sem fusível, nada interrompe essa corrente.',
    howTo: 'Leve o positivo da bateria primeiro a uma caixa de fusíveis, o mais perto possível da bateria. O cabo do motor de partida é a exceção comum.',
  },
  VOLTAGE_DROP: {
    severity: 'warning',
    title: 'Queda de tensão alta',
    why: 'Fio longo e fino perde tensão pelo caminho: o farol fica fraco e a bomba perde pressão.',
    howTo: 'Use uma bitola maior ou encurte o fio.',
  },
  GROUND_MIX_EMI: {
    severity: 'error',
    title: 'Terras misturados',
    why: 'A corrente de bobinas e motores passa pelo mesmo ponto dos sensores e altera a leitura deles.',
    howTo: 'Faça uma emenda só para os terras dos sensores e leve-a ao pino de terra de sensores da ECU.',
  },
  DUPLICATE_PIN: {
    severity: 'warning',
    title: 'Vários fios no mesmo pino',
    why: 'Dois fios crimpados no mesmo terminal costumam soltar, e a vedação do conector não fecha.',
    howTo: 'Coloque uma emenda: os fios se juntam nela e só um segue até o pino.',
  },
  SPLICE_UNUSED: {
    severity: 'info',
    title: 'Emenda incompleta',
    why: 'Uma emenda só faz sentido com dois fios ou mais.',
    howTo: 'Ligue os fios que faltam ou apague a emenda.',
  },
  RELAY_COIL_OPEN: {
    severity: 'warning',
    title: 'Relé sem comando',
    why: 'O relé só liga a carga quando a bobina, nos pinos 85 e 86, recebe positivo de um lado e terra do outro.',
    howTo: 'Ligue os pinos 85 e 86: um no terra e o outro no botão, na chave ou na saída da ECU.',
  },
  STATOR_PHASE_MISMATCH: {
    severity: 'warning',
    title: 'Fases com bitolas diferentes',
    why: 'As fases do estator levam a mesma corrente. A mais fina esquenta mais que as outras.',
    howTo: 'Use a mesma bitola em todos os fios do estator.',
  },
  CAN_NOT_TWISTED: {
    severity: 'warning',
    title: 'CAN sem par trançado',
    why: 'CAN High e CAN Low precisam andar trançados: assim o ruído atinge os dois igualmente e se cancela.',
    howTo: 'Marque os dois fios como par trançado e torça um no outro ao montar.',
  },
  TERMINAL_RANGE: {
    severity: 'warning',
    title: 'Fio não serve no terminal',
    why: 'Terminal crimpado em fio fora da medida solta ou corta os filetes, mesmo parecendo firme.',
    howTo: 'Escolha um conector de outra família para esse fio ou reveja a bitola.',
  },
  CONTACT_OVERLOAD: {
    severity: 'error',
    title: 'Corrente demais para o conector',
    why: 'Cada via do conector tem um limite próprio. Acima dele o contato esquenta e derrete a carcaça, mesmo com fio grosso.',
    howTo: 'Use um conector de corrente maior ou divida a carga em mais de uma via.',
  },
  ECU_PIN_OVERLOAD: {
    severity: 'error',
    title: 'Corrente demais para o pino da ECU',
    why: 'As saídas da ECU são fracas. Acima do limite, o componente interno queima e a placa pode ir junto.',
    howTo: 'Use a saída da ECU só para comandar um relé, e deixe o relé alimentar a carga. Se o valor de corrente do fio estiver errado, corrija-o.',
  },
  ECU_IGNITION_DIRECT: {
    severity: 'error',
    title: 'Saída de ignição alimentando carga',
    why: 'Essa saída só manda um sinal. Uma bobina comum ligada direto nela queima a ECU.',
    howTo: 'Use uma bobina com ignitor embutido, ou ponha um módulo de ignição entre a ECU e a bobina.',
  },
  ECU_5V_FED: {
    severity: 'error',
    title: '12 V na saída de 5 V',
    why: 'Esse pino fornece 5 V aos sensores. Receber os 12 V da bateria queima o processador e os sensores.',
    howTo: 'Ligue o +12 V no pino de alimentação da ECU e deixe este só para sensores de 5 V.',
  },
  FT450_PINOUT: {
    severity: 'error',
    title: 'Pinagem antiga da FT450',
    why: 'A versão anterior do app trazia pinos trocados: punha +12 V em uma entrada de sensor. Montar assim pode queimar a ECU.',
    howTo: 'Aplique a correção e confira cada pino no manual da FuelTech antes de montar.',
  },
  SHIELD_BOTH_ENDS: {
    severity: 'warning',
    title: 'Malha aterrada nas duas pontas',
    why: 'Com terra nas duas pontas, passa corrente pela malha e ela cria o ruído que deveria barrar.',
    howTo: 'Ligue a malha ao terra só no lado do módulo e isole a outra ponta.',
  },
  SHIELD_FLOATING: {
    severity: 'warning',
    title: 'Malha sem terra',
    why: 'Uma malha solta não leva o ruído embora: o cabo blindado passa a valer o mesmo que um comum.',
    howTo: 'No painel do fio, escolha em qual ponta a malha vai ao terra. O normal é o lado do módulo.',
  },
  NO_BRANCH: {
    severity: 'warning',
    title: 'Fio sem ramo',
    why: 'Sem ramo, o fio fica fora do cálculo de diâmetro, do revestimento e do gabarito.',
    howTo: 'Escolha em qual ramo do chicote esse fio passa.',
  },
} as const;

type RuleCode = keyof typeof RULES;

/** Corrente que o app usa em fios de sinal. Acima disso, o fio alimenta alguma coisa. */
const SIGNAL_MAX_A = 0.5;

function issue(
  code: RuleCode,
  target: string,
  message: string,
  extra: Partial<Pick<DrcIssue, 'wireId' | 'nodeId' | 'fix'>> = {}
): DrcIssue {
  return { id: `${code}-${target}`, code, message, ...RULES[code], ...extra };
}

function gaugeFix(wire: Wire, mm2: number | null): DrcFix | undefined {
  return mm2 && mm2 > wire.gaugeMm2
    ? { kind: 'set_gauge', wireId: wire.id, gaugeMm2: mm2, label: `Usar fio de ${decimal(mm2, 2)} mm²` }
    : undefined;
}

function checkWire(
  wire: Wire,
  project: HarnessProject,
  nodeById: Map<string, HarnessNode>,
  fuse: { fuseA: number; label: string } | undefined
): DrcIssue[] {
  const from = nodeById.get(wire.fromNodeId);
  const to = nodeById.get(wire.toNodeId);
  const fromPin = from?.pins.find((p) => p.id === wire.fromPinId);
  const toPin = to?.pins.find((p) => p.id === wire.toPinId);

  if (!from || !to || !fromPin || !toPin) {
    return [
      issue('WIRE_ORPHAN', wire.id, `O fio "${wire.label}" perdeu uma das pontas.`, {
        wireId: wire.id,
        fix: { kind: 'delete_wire', wireId: wire.id, label: 'Apagar este fio' },
      }),
    ];
  }

  const found: DrcIssue[] = [];
  const at = { wireId: wire.id };

  if (from.id === to.id && fromPin.id === toPin.id) {
    found.push(
      issue('SELF_LOOP', wire.id, `O fio "${wire.label}" começa e termina em ${from.code}:${fromPin.number}.`, {
        ...at,
        fix: { kind: 'delete_wire', wireId: wire.id, label: 'Apagar este fio' },
      })
    );
  }

  const roles = [fromPin.role, toPin.role];
  const hasGround = roles.includes('ground') || roles.includes('sensor_ground');
  if (roles.includes('power') && hasGround && from.kind !== 'splice' && to.kind !== 'splice') {
    found.push(
      issue(
        'SHORT_CIRCUIT',
        wire.id,
        `"${wire.label}" liga ${from.code}:${fromPin.number} (${fromPin.label}) direto em ${to.code}:${toPin.number} (${toPin.label}).`,
        at
      )
    );
  }

  const ampacity = wireAmpacityA(wire);
  const betterGauge = gaugeFix(wire, suggestGaugeMm2(wire, project.systemVoltage, fuse?.fuseA));
  const load = wire.expectedCurrentA;

  if (load > ampacity) {
    found.push(
      issue(
        'UNDER_GAUGE',
        wire.id,
        `"${wire.label}" (${decimal(wire.gaugeMm2, 2)} mm²) aguenta ${decimal(ampacity)} A e está com ${decimal(load)} A.`,
        { ...at, fix: betterGauge }
      )
    );
  } else if (load > ampacity * 0.8) {
    found.push(
      issue(
        'TIGHT_AMPACITY',
        wire.id,
        `"${wire.label}" (${decimal(wire.gaugeMm2, 2)} mm²) aguenta ${decimal(ampacity)} A e está com ${decimal(load)} A.`,
        { ...at, fix: betterGauge }
      )
    );
  }

  if (fuse && fuse.fuseA > ampacity) {
    found.push(
      issue(
        'FUSE_OVER_WIRE',
        wire.id,
        `O fusível ${fuse.label} é de ${decimal(fuse.fuseA)} A, mas "${wire.label}" (${decimal(wire.gaugeMm2, 2)} mm²) aguenta só ${decimal(ampacity)} A.`,
        { ...at, fix: betterGauge }
      )
    );
  }
  if (fuse && load > fuse.fuseA * 0.8 + 1e-9) {
    found.push(
      issue(
        'FUSE_TOO_SMALL',
        wire.id,
        `"${wire.label}" leva ${decimal(load)} A e o fusível ${fuse.label} é de ${decimal(fuse.fuseA)} A.`,
        at
      )
    );
  }

  const dropPct =
    (calculateVoltageDropV(wire.gaugeMm2, wire.insulation, load, wire.lengthMm / 1000) / project.systemVoltage) *
    100;
  if (dropPct > MAX_WIRE_DROP_PCT) {
    found.push(
      issue(
        'VOLTAGE_DROP',
        wire.id,
        `"${wire.label}" perde ${decimal(dropPct)}% da tensão em ${wire.lengthMm} mm.`,
        { ...at, fix: betterGauge }
      )
    );
  }

  for (const [node, pin] of [[from, fromPin], [to, toPin]] as const) {
    const parts = familyOf(node)?.data;
    if (!parts) continue;
    const place = `${node.code}:${pin.number}`;
    const [min, max] = terminalRange(parts);
    if (wire.gaugeMm2 < min || wire.gaugeMm2 > max) {
      found.push(
        issue(
          'TERMINAL_RANGE',
          `${wire.id}-${pin.id}`,
          `"${wire.label}" tem ${decimal(wire.gaugeMm2, 2)} mm², e os terminais ${parts.name} em ${place} aceitam de ${decimal(min, 2)} a ${decimal(max, 2)} mm².`,
          at
        )
      );
    }
    if (parts.maxContactA !== null && load > parts.maxContactA) {
      found.push(
        issue(
          'CONTACT_OVERLOAD',
          `${wire.id}-${pin.id}`,
          `${place} é ${parts.name}, de até ${decimal(parts.maxContactA)} A por via, e recebe ${decimal(load)} A.`,
          at
        )
      );
    }
  }

  for (const [node, pin, other, otherPin] of [[from, fromPin, to, toPin], [to, toPin, from, fromPin]] as const) {
    const known = templatePinOf(node, pin);
    if (!known) continue;
    const place = `${node.code}:${pin.number} (${pin.label})`;
    if (known.out5V && (fuse || (other.kind === 'battery' && otherPin.role === 'power'))) {
      found.push(issue('ECU_5V_FED', `${wire.id}-${pin.id}`, `"${wire.label}" leva 12 V até ${place}.`, at));
    } else if (known.signalOnly && load > (known.maxA ?? SIGNAL_MAX_A)) {
      found.push(issue('ECU_IGNITION_DIRECT', `${wire.id}-${pin.id}`, `"${wire.label}" está com ${decimal(load, 2)} A em ${place}.`, at));
    } else if (known.maxA && load > known.maxA) {
      found.push(issue('ECU_PIN_OVERLOAD', `${wire.id}-${pin.id}`, `${place} aceita até ${decimal(known.maxA, 2)} A e está com ${decimal(load, 2)} A.`, at));
    }
  }

  if (wire.shielded && wire.shieldGround === 'both') {
    found.push(
      issue('SHIELD_BOTH_ENDS', wire.id, `A malha de "${wire.label}" está ligada em ${from.code} e em ${to.code}.`, {
        ...at,
        fix: { kind: 'shield_one_end', wireId: wire.id, label: `Aterrar só em ${from.code}` },
      })
    );
  } else if (wire.shielded && (wire.shieldGround ?? 'none') === 'none') {
    found.push(issue('SHIELD_FLOATING', wire.id, `A malha de "${wire.label}" não vai ao terra em nenhuma ponta.`, at));
  }

  if (!project.branches.some((b) => b.id === wire.branchId)) {
    const first = project.branches[0];
    found.push(
      issue('NO_BRANCH', wire.id, `"${wire.label}" não está em nenhum ramo.`, {
        ...at,
        fix: first && {
          kind: 'set_branch',
          wireId: wire.id,
          branchId: first.id,
          label: `Colocar em "${first.name}"`,
        },
      })
    );
  }

  const battery = [
    { node: from, pin: fromPin, other: to },
    { node: to, pin: toPin, other: from },
  ].find((e) => e.node.kind === 'battery' && e.pin.role === 'power');
  if (battery && battery.other.kind !== 'fusebox' && !hasGround) {
    found.push(
      issue(
        'UNFUSED_BATTERY',
        wire.id,
        `"${wire.label}" sai da bateria e vai para ${battery.other.code} sem passar por um fusível.`,
        at
      )
    );
  }

  return found;
}

function checkPins(project: HarnessProject, nodeById: Map<string, HarnessNode>): DrcIssue[] {
  const usage = new Map<string, Map<string, Wire[]>>();
  for (const w of project.wires) {
    for (const [nodeId, pinId] of [
      [w.fromNodeId, w.fromPinId],
      [w.toNodeId, w.toPinId],
    ]) {
      const pins = usage.get(nodeId) ?? new Map<string, Wire[]>();
      pins.set(pinId, [...(pins.get(pinId) ?? []), w]);
      usage.set(nodeId, pins);
    }
  }

  const found: DrcIssue[] = [];
  usage.forEach((pins, nodeId) => {
    const node = nodeById.get(nodeId);
    // Emenda, bateria e ponto de terra existem para receber vários fios.
    if (!node || ['splice', 'battery', 'ground_point'].includes(node.kind)) return;
    pins.forEach((wires, pinId) => {
      const pin = node.pins.find((p) => p.id === pinId);
      const labels = [...new Set(wires.map((w) => w.label))];
      if (!pin || new Set(wires.map((w) => w.id)).size < 2) return;
      found.push(
        issue(
          'DUPLICATE_PIN',
          `${nodeId}-${pinId}`,
          `O pino ${pin.number} de ${node.code} recebe ${wires.length} fios: ${labels.join(', ')}.`,
          { nodeId }
        )
      );
    });
  });
  return found;
}

function checkNode(node: HarnessNode, project: HarnessProject): DrcIssue[] {
  const wires = project.wires.filter((w) => w.fromNodeId === node.id || w.toNodeId === node.id);
  const at = { nodeId: node.id };

  if (hasOldFt450Pinout(node)) {
    return [
      issue('FT450_PINOUT', node.id, `${node.code} usa a numeração antiga dos pinos da FT450.`, {
        ...at,
        fix: { kind: 'ft450_pinout', nodeId: node.id, label: 'Corrigir a numeração' },
      }),
    ];
  }

  if (node.kind === 'splice') {
    const found: DrcIssue[] = [];
    if (wires.length < 2) {
      found.push(
        issue('SPLICE_UNUSED', node.id, `A emenda ${node.code} tem ${wires.length} fio(s) ligado(s).`, at)
      );
    }
    const types = new Set(wires.map((w) => w.circuitType));
    if (types.has('ground') && types.has('sensor_ground')) {
      found.push(
        issue(
          'GROUND_MIX_EMI',
          node.id,
          `A emenda ${node.code} junta terra de potência com terra de sensores.`,
          at
        )
      );
    }
    return found;
  }

  if (node.kind === 'relay') {
    const used = new Set(
      wires
        .flatMap((w) => [
          w.fromNodeId === node.id ? w.fromPinId : '',
          w.toNodeId === node.id ? w.toPinId : '',
        ])
        .map((id) => node.pins.find((p) => p.id === id)?.number)
    );
    const missing = ['85', '86'].filter((n) => !used.has(n));
    if (wires.length > 0 && missing.length > 0) {
      return [
        issue(
          'RELAY_COIL_OPEN',
          node.id,
          `O relé ${node.code} está sem fio no pino ${missing.join(' e no ')}.`,
          at
        ),
      ];
    }
  }
  return [];
}

function checkProject(project: HarnessProject): DrcIssue[] {
  const found: DrcIssue[] = [];

  const stator = project.wires.filter((w) => w.circuitType === 'stator_ac');
  if (new Set(stator.map((w) => w.gaugeMm2)).size > 1) {
    found.push(
      issue(
        'STATOR_PHASE_MISMATCH',
        'project',
        `Fios do estator: ${stator.map((w) => `${w.label} ${decimal(w.gaugeMm2, 2)} mm²`).join(', ')}.`,
        { wireId: stator[0].id }
      )
    );
  }

  const loose = project.wires.filter((w) => w.circuitType === 'can' && !w.twistedPairGroup);
  if (loose.length > 0) {
    found.push(
      issue(
        'CAN_NOT_TWISTED',
        'project',
        `Sem par definido: ${loose.map((w) => w.label).join(', ')}.`,
        {
          wireId: loose[0].id,
          fix:
            loose.length === 2
              ? { kind: 'pair_can', wireIds: loose.map((w) => w.id), label: 'Marcar como par trançado' }
              : undefined,
        }
      )
    );
  }
  return found;
}

const ORDER = { error: 0, warning: 1, info: 2 };

/** Verificação elétrica do projeto, dos problemas mais graves para os mais leves. */
export function runDrc(project: HarnessProject): DrcIssue[] {
  const nodeById = new Map(project.nodes.map((n) => [n.id, n]));
  const fuses = mapProtectingFuses(project, nodeById);
  return [
    ...project.wires.flatMap((w) => checkWire(w, project, nodeById, fuses.get(w.id))),
    ...checkPins(project, nodeById),
    ...project.nodes.flatMap((n) => checkNode(n, project)),
    ...checkProject(project),
  ].sort((a, b) => ORDER[a.severity] - ORDER[b.severity]);
}
