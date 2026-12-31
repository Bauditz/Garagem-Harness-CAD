/**
 * Correções nos dados que a v2.0.0 gravava errado. Naquela versão não havia como editar
 * conectores, então estes valores vieram do app, nunca da pessoa.
 */
import { HarnessNode } from '../types/harness';

const POWER_MODULES = /^(STATOR-3PH|FH020AA)/;

export function migrateLegacyFamily(node: HarnessNode): HarnessNode {
  const family = node.connectorFamily;
  if (family === 'Sumitomo MT090') {
    // 6189-0133 é HW090 no catálogo da Sumitomo; estator e retificador não usam terminal 090.
    if (node.partNumber === '6189-0133') return { ...node, connectorFamily: 'Sumitomo HW090' };
    if (POWER_MODULES.test(node.partNumber ?? '')) return { ...node, connectorFamily: 'Conector de potência' };
  }
  if (family === 'AMP Superseal') {
    const next = !node.partNumber?.startsWith('FT450')
      ? node.kind === 'ecu' ? 'Conector do módulo' : 'AMP Superseal 1.5'
      : 'Superseal 1.0';
    return { ...node, connectorFamily: next };
  }
  if (family === 'Deutsch DTM' && node.kind === 'ecu') return { ...node, connectorFamily: 'Conector do módulo' };
  return node;
}

/** Pino antigo do app → pino do manual da FuelTech, com o nome correto. */
const FT450_FIX: Record<string, { number: string; label: string }> = {
  A1: { number: '1', label: 'Saída azul 1 (bico 1)' },
  A2: { number: '2', label: 'Saída azul 2 (bico 2)' },
  A5: { number: '8', label: 'Saída cinza 1 (bobina 1)' },
  A6: { number: '9', label: 'Saída cinza 2 (bobina 2)' },
  A13: { number: '20', label: 'Entrada branca 1 (TPS)' },
  A14: { number: '21', label: 'Entrada branca 2 (temp. motor)' },
  A19: { number: '14', label: 'Saída +5 V dos sensores' },
  A20: { number: '?', label: 'Terra de sensores (veja o manual)' },
  A23: { number: '16', label: 'CAN A (+)' },
  A24: { number: '15', label: 'CAN A (−)' },
  A25: { number: '13', label: '+12 V pós-relé' },
  A26: { number: '7', label: 'Terra de potência' },
};

export function hasOldFt450Pinout(node: HarnessNode): boolean {
  return Boolean(node.partNumber?.startsWith('FT450')) && node.pins.some((p) => p.number in FT450_FIX);
}

export function fixFt450Pinout(node: HarnessNode): HarnessNode {
  return { ...node, pins: node.pins.map((p) => ({ ...p, ...FT450_FIX[p.number] })) };
}
