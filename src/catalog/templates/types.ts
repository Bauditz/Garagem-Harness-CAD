import { CircuitType, NodeKind, Pin } from '../../types/harness';
import type { SourceId } from '../verified';

export type TemplateCategory = 'basico' | 'eletrica' | 'conectores' | 'moto' | 'ecu' | 'injecao' | 'minhas';

export interface TemplatePin extends Pick<Pin, 'number' | 'label' | 'role' | 'fuseA'> {
  /** Corrente máxima da via segundo o manual do módulo. Sem valor documentado, deixe vazio. */
  maxA?: number;
  /** Saída que só comanda outro módulo, como a de ignição. */
  signalOnly?: boolean;
  /** Saída de +5 V: nunca pode receber os 12 V do veículo. */
  out5V?: boolean;
}

export interface NodeTemplate {
  templateId: string;
  category: TemplateCategory;
  codePrefix: string;
  name: string;
  /** Uma frase para quem nunca viu a peça. */
  description?: string;
  kind: NodeKind;
  connectorFamily: string;
  partNumber: string;
  pins: TemplatePin[];
  /** Chaves e botões da peça, para o simulador e para achar o fusível que protege cada fio. */
  controls?: SwitchControl[];
  /** Pinos sempre ligados entre si por dentro, como 49 e 49a do relé de seta. */
  joins?: PinJoin[];
  photo?: string;
  cavityRows?: string[][];
  /** Avisos que a pessoa precisa ler antes de ligar, mostrados nos detalhes da peça. */
  notes?: string[];
  /** Manual ou projeto de onde veio a pinagem. */
  source?: SourceId;
  /** Posição das vias pelo lado dos fios, quando o manual do módulo mostra. */
  face?: { rows: string[][]; orientation: string; /** Pinos que ficam em outro borne. */ aside?: string[] };
}

/** Dois números de pino que se tocam por dentro da peça. */
export type PinJoin = readonly [string, string];

export interface SwitchControl {
  id: string;
  label: string;
  /** A primeira posição é a de repouso. */
  positions: Array<{ label: string; joins: PinJoin[] }>;
  /** Só fica ligado enquanto a pessoa aperta. */
  momentary?: boolean;
}

export const onOff = (id: string, label: string, join: PinJoin, momentary = false): SwitchControl => ({
  id,
  label,
  momentary,
  positions: [
    { label: momentary ? 'Solto' : 'Desligado', joins: [] },
    { label: momentary ? 'Apertado' : 'Ligado', joins: [join] },
  ],
});

export function pin(number: string, label: string, role?: CircuitType, fuseA?: number): TemplatePin {
  return { number, label, ...(role ? { role } : {}), ...(fuseA ? { fuseA } : {}) };
}

export function numberedPins(count: number): TemplatePin[] {
  return Array.from({ length: count }, (_, i) => pin(String(i + 1), `Pino ${i + 1}`));
}
