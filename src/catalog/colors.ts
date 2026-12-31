import { CircuitType, CustomColor, HarnessProject } from '../types/harness';

export const AUTOMOTIVE_COLORS: CustomColor[] = [
  { name: 'Vermelho (RD)', hex: '#ef4444' },
  { name: 'Preto (BK)', hex: '#1e293b' },
  { name: 'Amarelo (YL)', hex: '#eab308' },
  { name: 'Azul (BU)', hex: '#3b82f6' },
  { name: 'Verde (GN)', hex: '#22c55e' },
  { name: 'Branco (WH)', hex: '#f8fafc' },
  { name: 'Laranja (OG)', hex: '#f97316' },
  { name: 'Marrom (BN)', hex: '#92400e' },
  { name: 'Roxo (VT)', hex: '#a855f7' },
  { name: 'Cinza (GY)', hex: '#94a3b8' },
  { name: 'Rosa (PK)', hex: '#ec4899' },
  { name: 'Ciano (CY)', hex: '#06b6d4' },
];

export const CIRCUIT_TYPE_LABELS: Record<CircuitType, { label: string; color: string }> = {
  power: { label: 'Alimentação (+)', color: '#ef4444' },
  ground: { label: 'Terra de potência', color: '#64748b' },
  sensor_ground: { label: 'Terra de sensores', color: '#0ea5e9' },
  signal: { label: 'Sinal ou comando', color: '#22c55e' },
  can: { label: 'Rede CAN', color: '#a855f7' },
  stator_ac: { label: 'Estator (AC)', color: '#eab308' },
  ignition: { label: 'Ignição ou bobina', color: '#f97316' },
};

const byName = (start: string) => AUTOMOTIVE_COLORS.find((c) => c.name.startsWith(start))!;
const SIGNAL_COLORS = ['Azul', 'Verde', 'Roxo', 'Rosa', 'Ciano', 'Cinza', 'Marrom', 'Branco'].map(byName);

/** Cor de costume: vermelho no positivo, preto no terra, e uma cor nova para cada sinal. */
export function defaultColorFor(type: CircuitType, project: HarnessProject): CustomColor {
  switch (type) {
    case 'power':
      return byName('Vermelho');
    case 'ground':
    case 'sensor_ground':
      return byName('Preto');
    case 'stator_ac':
      return byName('Amarelo');
    case 'ignition':
      return byName('Laranja');
    default: {
      const signals = project.wires.filter((w) => ['signal', 'can'].includes(w.circuitType));
      return SIGNAL_COLORS[signals.length % SIGNAL_COLORS.length];
    }
  }
}

export function colorName(hex: string, favorites: CustomColor[]): string {
  const same = (c: CustomColor) => c.hex.toLowerCase() === hex.toLowerCase();
  return (AUTOMOTIVE_COLORS.find(same) ?? favorites.find(same))?.name ?? hex.toUpperCase();
}
