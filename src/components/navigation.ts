import {
  Calculator, CheckSquare, FileText, History, Power, GitBranch, GraduationCap, Home, Layers, LucideIcon,
  Map as MapIcon, Plug, Scissors, ShieldCheck, ShoppingCart, Table2, Zap,
} from 'lucide-react';
import { AppMode } from '../store/useUiStore';
import { TabId } from '../types/harness';

export interface NavItem {
  id: TabId;
  label: string;
  icon: LucideIcon;
  /** Telas avançadas só aparecem no Modo Completo. */
  fullOnly?: boolean;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const NAVIGATION: NavGroup[] = [
  {
    title: '',
    items: [
      { id: 'home', label: 'Início', icon: Home },
      { id: 'learn', label: 'Aprender', icon: GraduationCap },
    ],
  },
  {
    title: '1. Desenhar',
    items: [
      { id: 'schematic', label: 'Esquemático', icon: GitBranch },
      { id: 'connections', label: 'Tabela de fios', icon: Table2, fullOnly: true },
      { id: 'connectors', label: 'Conectores de frente', icon: Plug, fullOnly: true },
    ],
  },
  {
    title: '2. Conferir',
    items: [
      { id: 'check', label: 'Conferência', icon: ShieldCheck },
      { id: 'simulate', label: 'Ligar a chave', icon: Power },
      { id: 'calculator', label: 'Calculadora', icon: Calculator, fullOnly: true },
    ],
  },
  {
    title: '3. Comprar',
    items: [{ id: 'bom', label: 'Lista de materiais', icon: ShoppingCart }],
  },
  {
    title: '4. Montar',
    items: [
      { id: 'cutlist', label: 'Lista de corte', icon: Scissors },
      { id: 'concentric', label: 'Trança e revestimento', icon: Layers, fullOnly: true },
      { id: 'formboard', label: 'Gabarito e etiquetas', icon: MapIcon, fullOnly: true },
      { id: 'bench', label: 'Bancada', icon: CheckSquare },
      { id: 'test', label: 'Teste com multímetro', icon: Zap },
      { id: 'package', label: 'Imprimir tudo', icon: FileText },
      { id: 'versions', label: 'Versões guardadas', icon: History, fullOnly: true },
    ],
  },
];

/** A tela aberta continua no menu mesmo quando o modo atual a esconderia. */
export function visibleNavigation(mode: AppMode, current: TabId): NavGroup[] {
  return NAVIGATION.map((group) => ({
    ...group,
    items: group.items.filter((i) => mode === 'full' || !i.fullOnly || i.id === current),
  }));
}
