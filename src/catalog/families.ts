import { HarnessNode } from '../types/harness';
import { AMPACITY_A, FAMILIES, Family, Housing, MINI_ISO_RELAY, Terminal, WireSeal } from './verified';

/** O que o app sabe sobre um tipo de conector. `data` só existe quando há fonte do fabricante. */
export interface ConnectorFamily {
  id: string;
  /** Descrição do terminal quando não há código conferido. */
  terminalName: string;
  sealNote: string;
  crimpTool: string;
  data?: Family;
}

const CRIMP_TOOL: Record<string, string> = {
  deutsch_dt: 'Alicate de 4 pontos HDT-48-00, para terminal Deutsch sólido',
  deutsch_dtm: 'Alicate de 4 pontos HDT-48-00, para terminal Deutsch sólido',
  amp_superseal_15: 'Alicate para terminal aberto com matriz de selo (TE 539635-1 ou 58583-1)',
};

const fromManufacturer = (data: Family): ConnectorFamily => ({
  id: data.name,
  terminalName: `Terminal ${data.name}`,
  sealNote: data.integratedSealOdMm ? 'A vedação já vem no corpo' : 'Um selo de borracha por fio',
  crimpTool: CRIMP_TOOL[data.id] ?? 'Alicate para terminal aberto (tipo F) com matriz de selo',
  data,
});

const generic = (id: string, terminalName: string, sealNote: string, crimpTool: string): ConnectorFamily => ({
  id, terminalName, sealNote, crimpTool,
});

export const CONNECTOR_FAMILIES: readonly ConnectorFamily[] = [
  ...FAMILIES.map(fromManufacturer),
  generic('DIN Faston 6.3mm', 'Terminal Faston fêmea 6,3 mm com trava', 'Sem vedação: proteja da água', 'Alicate para terminal aberto 6,3 mm'),
  generic('Terminal Olhal', 'Terminal olhal, furo conforme o parafuso', 'Cubra com termo-retrátil com cola', 'Alicate para terminal olhal'),
  generic('Conector de potência', 'Terminal de alta corrente, conforme o conector da peça', 'Conforme o conector da peça', 'Alicate para terminal aberto de alta corrente'),
  generic('Superseal 1.0', 'Terminal Superseal 1.0, conforme o chicote da ECU', 'Vedação em bloco no corpo', 'Alicate para terminal Superseal 1.0'),
  generic('IDC 40 vias (2,54 mm)', 'Contato para conector de 2,54 mm (Dupont)', 'Sem vedação: monte dentro da cabine', 'Alicate para contato Dupont 2,54 mm'),
  generic('Borne de parafuso', 'Terminal tubular (ilhós)', 'Sem vedação: monte dentro da cabine', 'Alicate para terminal tubular'),
  generic('Delphi Sicma 24 vias', 'Terminal Delphi Sicma, do kit de conectores da ECU', 'Conforme o conector da ECU', 'Alicate para terminal aberto'),
  generic('Micro-Fit 3.0', 'Terminal Micro-Fit 3.0 fêmea', 'Sem vedação: monte dentro da cabine', 'Alicate para terminal Micro-Fit 3.0'),
  generic('Conector da peça', 'Terminal conforme o conector da peça', 'Conforme o conector da peça', 'Alicate conforme o terminal da peça'),
  generic('Conector do módulo', 'Terminal conforme o conector do módulo', 'Conforme o conector do módulo', 'Alicate conforme o terminal do módulo'),
  generic('Porta-fusível em linha', 'Luva de emenda para o porta-fusível', 'Cubra as emendas com termo-retrátil com cola', 'Alicate de luva e soprador térmico'),
  generic('Emenda Crimpada', 'Luva de emenda paralela', 'Cubra com termo-retrátil com cola 3:1', 'Alicate de luva e soprador térmico'),
];

const BY_ID = new Map(CONNECTOR_FAMILIES.map((f) => [f.id, f]));

export function familyOf(node: Pick<HarnessNode, 'connectorFamily'>): ConnectorFamily | undefined {
  return node.connectorFamily ? BY_ID.get(node.connectorFamily) : undefined;
}

/** Carcaça exata da peça. Um código com macho e fêmea juntos não define nenhuma das duas. */
export function housingOf(node: Pick<HarnessNode, 'connectorFamily' | 'partNumber'>): Housing | undefined {
  return familyOf(node)?.data?.housings.find((h) => h.pn === node.partNumber?.trim());
}

const EPS = 1e-9;

export function terminalFor(
  family: Family,
  gender: 'pin' | 'socket' | undefined,
  mm2: number
): Terminal | undefined {
  return family.terminals.find(
    (t) => (!gender || t.gender === gender) && mm2 >= t.mm2[0] - EPS && mm2 <= t.mm2[1] + EPS
  );
}

/** Menor e maior fio que algum terminal da família aceita. */
export function terminalRange(family: Family): [number, number] {
  return [
    Math.min(...family.terminals.map((t) => t.mm2[0])),
    Math.max(...family.terminals.map((t) => t.mm2[1])),
  ];
}

export function sealFor(family: Family, insulationOdMm: number): WireSeal | undefined {
  return family.wireSeals.find(
    (s) => insulationOdMm >= s.insulationOdMm[0] - EPS && insulationOdMm <= s.insulationOdMm[1] + EPS
  );
}

export { AMPACITY_A, FAMILIES, MINI_ISO_RELAY };
