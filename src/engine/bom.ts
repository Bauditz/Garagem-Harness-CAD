import { decimal } from '../format';
import { ConnectorFamily, familyOf, housingOf, sealFor, terminalFor } from '../catalog/families';
import { HarnessNode, HarnessProject, Pin, Wire } from '../types/harness';
import { HarnessAnalysis } from './analysis';
import { getWireGaugeSpec } from './electrical';
import { sleevingPriceKey, wirePriceKey } from './prices';

export type BomCategory = 'Fios' | 'Revestimento' | 'Conectores e módulos' | 'Emendas' | 'Terminais' | 'Vedação' | 'Fusíveis';

export interface BomRow {
  key: string;
  category: BomCategory;
  description: string;
  detail?: string;
  qty: number;
  unit: 'm' | 'un';
  priceKey: string;
  /** null = a pessoa ainda não informou o preço. */
  unitPrice: number | null;
  subtotal: number;
}

export interface Bom {
  rows: BomRow[];
  tools: string[];
  total: number;
  missingPrices: number;
}

/** Compra-se fio com 15% de sobra e revestimento com 10%. */
const WIRE_SPARE = 1.15;
const SLEEVING_SPARE = 1.1;

type Draft = Omit<BomRow, 'unitPrice' | 'subtotal'>;

export function buildBom(project: HarnessProject, analysis: HarnessAnalysis): Bom {
  const drafts = new Map<string, Draft>();
  const tools = new Set(['Decapador de fio (22 a 10 AWG)', 'Multímetro com teste de continuidade']);

  const add = (item: Draft) => {
    const existing = drafts.get(item.key);
    if (existing) existing.qty += item.qty;
    else drafts.set(item.key, item);
  };

  for (const { wire, cutMm, awg } of analysis.rows) {
    const color = [wire.baseColorName, wire.stripeColorName].filter(Boolean).join(' / ');
    add({
      key: `wire-${wire.gaugeMm2}-${wire.insulation}-${color}${wire.shielded ? '-malha' : ''}`,
      category: 'Fios',
      description: `Fio ${decimal(wire.gaugeMm2, 2)} mm² (${awg}) ${wire.insulation.toUpperCase()}, ${color}`,
      detail: wire.shielded ? 'Com malha: compre como cabo blindado' : undefined,
      qty: (cutMm / 1000) * WIRE_SPARE,
      unit: 'm',
      priceKey: wirePriceKey(wire.gaugeMm2),
    });
  }

  for (const { branch, analysis: physical } of analysis.branches) {
    if (physical.wireCount === 0) continue;
    add({
      key: `sleeve-${branch.sleeving}-${physical.sleevingLabel}`,
      category: 'Revestimento',
      description: physical.sleevingLabel,
      qty: (branch.lengthMm / 1000) * SLEEVING_SPARE,
      unit: 'm',
      priceKey: sleevingPriceKey(branch.sleeving),
    });
  }

  for (const node of project.nodes) {
    const family = familyOf(node);
    if (family) tools.add(family.crimpTool);

    if (node.kind === 'splice') {
      add({
        key: 'splice',
        category: 'Emendas',
        description: 'Luva de emenda com termo-retrátil com cola',
        qty: 1,
        unit: 'un',
        priceKey: 'splice_unit',
      });
      continue;
    }

    if (node.kind !== 'ground_point' && node.kind !== 'battery') {
      const id = node.partNumber || node.name;
      add({
        key: `node-${node.kind}-${id}`,
        category: 'Conectores e módulos',
        description: node.partNumber ? `${node.name} (${node.partNumber})` : node.name,
        detail: thinSealNote(node, family, project.wires),
        qty: 1,
        unit: 'un',
        priceKey: 'connector_unit',
      });
    }

    for (const pin of node.pins) {
      if (node.kind !== 'fusebox' || !pin.fuseA) continue;
      add({
        key: `fuse-${pin.fuseA}`,
        category: 'Fusíveis',
        description: `Fusível de lâmina ${decimal(pin.fuseA)} A`,
        qty: 1,
        unit: 'un',
        priceKey: 'fuse_unit',
      });
    }

    if (family) pinParts(node, family, project.wires).forEach(add);
  }

  const order: BomCategory[] = [
    'Fios', 'Revestimento', 'Conectores e módulos', 'Terminais', 'Vedação', 'Emendas', 'Fusíveis',
  ];
  const rows = [...drafts.values()]
    .sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category))
    .map((d): BomRow => {
      const qty = Number(d.qty.toFixed(2));
      const unitPrice = project.bomPrices[d.priceKey] ?? null;
      return { ...d, qty, unitPrice, subtotal: qty * (unitPrice ?? 0) };
    });

  return {
    rows,
    tools: [...tools],
    total: rows.reduce((sum, r) => sum + r.subtotal, 0),
    missingPrices: rows.filter((r) => r.unitPrice === null).length,
  };
}

/** Isolação medida no próprio fio: é ela que decide o selo. */
const insulationOd = (wire: Wire) => getWireGaugeSpec(wire.gaugeMm2).odMm[wire.insulation];

/** Deutsch DT comum não veda fio de capa fina: existe uma versão própria. */
function thinSealNote(node: HarnessNode, family: ConnectorFamily | undefined, wires: Wire[]): string | undefined {
  const seal = family?.data?.integratedSealOdMm;
  if (!seal?.thin) return undefined;
  const thin = wires.some(
    (w) => (w.fromNodeId === node.id || w.toNodeId === node.id) && insulationOd(w) < seal.standard[0]
  );
  return thin ? 'A capa do fio é fina: peça a versão com vedação E-seal' : undefined;
}

/** Terminais, selos, tampões e trava de uma peça, escolhidos pela bitola e pela capa de cada fio. */
function pinParts(node: HarnessNode, family: ConnectorFamily, wires: Wire[]): Draft[] {
  const parts: Draft[] = [];
  const wiresAt = (pin: Pin) =>
    wires.filter(
      (w) =>
        (w.fromNodeId === node.id && w.fromPinId === pin.id) ||
        (w.toNodeId === node.id && w.toPinId === pin.id)
    );
  const push = (
    kind: 'terminal' | 'seal' | 'plug' | 'lock',
    category: BomCategory,
    id: string,
    description: string,
    detail?: string
  ) =>
    parts.push({ key: `${kind}-${id}`, category, description, detail, qty: 1, unit: 'un', priceKey: `${kind}_unit` });

  const { data } = family;
  const housing = housingOf(node);

  for (const pin of node.pins) {
    // Dois fios no mesmo pino dividem um terminal; o mais grosso decide a medida.
    const [wire] = wiresAt(pin).sort((a, b) => b.gaugeMm2 - a.gaugeMm2);

    if (!data) {
      if (wire) push('terminal', 'Terminais', `${family.id}-${wire.gaugeMm2}`, `${family.terminalName}, fio de ${decimal(wire.gaugeMm2, 2)} mm²`);
      continue;
    }

    if (!wire) {
      if (data.cavityPlug) {
        push('plug', 'Vedação', data.cavityPlug.pn, `Tampão ${family.id} (${data.cavityPlug.pn})`);
      }
      continue;
    }

    const terminal = terminalFor(data, housing?.contactGender, wire.gaugeMm2);
    if (terminal) {
      const gender = terminal.gender === 'pin' ? 'macho' : 'fêmea';
      push(
        'terminal',
        'Terminais',
        terminal.pn,
        `Terminal ${family.id} ${gender} (${terminal.pn})`,
        housing ? undefined : `Escolha a carcaça de ${node.code} para confirmar macho ou fêmea`
      );
    } else {
      push('terminal', 'Terminais', `${family.id}-x-${wire.gaugeMm2}`, `Terminal ${family.id} para ${decimal(wire.gaugeMm2, 2)} mm²`, 'Não existe nesta família: veja a Conferência');
    }

    const od = insulationOd(wire);
    if (data.wireSeals.length > 0) {
      const seal = sealFor(data, od);
      if (seal) push('seal', 'Vedação', seal.pn, `Selo de fio ${family.id} ${seal.color} (${seal.pn})`);
      else push('seal', 'Vedação', `${family.id}-${od}`, `Selo de fio para capa de ${decimal(od, 2)} mm`, `Nenhum selo ${family.id} conferido serve nessa medida`);
    }
  }

  if (housing?.secondaryLock && /^[A-Z0-9-]+$/.test(housing.secondaryLock)) {
    push('lock', 'Terminais', housing.secondaryLock, `Trava secundária (${housing.secondaryLock})`);
  }
  return parts;
}
