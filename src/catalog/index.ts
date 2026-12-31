import { BASIC_TEMPLATES } from './templates/basics';
import { CONNECTOR_TEMPLATES } from './templates/connectors';
import { CORE_ELECTRICAL_TEMPLATES } from './templates/core';
import { ECU_TEMPLATES } from './templates/ecu';
import { INJECTION_TEMPLATES } from './templates/injection';
import { MOTO_TEMPLATES } from './templates/moto';
import { SPEEDUINO_TEMPLATES } from './templates/speeduino';
import { NodeTemplate, TemplateCategory, TemplatePin } from './templates/types';

export type { NodeTemplate, TemplateCategory } from './templates/types';

/** Biblioteca completa. Para uma peça nova, basta acrescentá-la em um arquivo de templates/. */
export const ALL_TEMPLATES: readonly NodeTemplate[] = [
  ...BASIC_TEMPLATES,
  ...CORE_ELECTRICAL_TEMPLATES,
  ...CONNECTOR_TEMPLATES,
  ...MOTO_TEMPLATES,
  ...ECU_TEMPLATES,
  ...SPEEDUINO_TEMPLATES,
  ...INJECTION_TEMPLATES,
];

export const TEMPLATE_CATEGORIES: ReadonlyArray<{ id: TemplateCategory; label: string }> = [
  { id: 'basico', label: 'Básico' },
  { id: 'eletrica', label: 'Fusível e relé' },
  { id: 'conectores', label: 'Conectores' },
  { id: 'moto', label: 'Moto' },
  { id: 'ecu', label: 'ECU' },
  { id: 'injecao', label: 'Sensores e bicos' },
  { id: 'minhas', label: 'Minhas peças' },
];

/** Peça da biblioteca de onde um componente nasceu, se ainda existir. */
export const templateOf = (node: { templateId?: string }): NodeTemplate | undefined =>
  ALL_TEMPLATES.find((t) => t.templateId === node.templateId);

/** O que a biblioteca sabe sobre um pino. Some se a pessoa trocar o número. */
export const templatePinOf = (node: { templateId?: string }, pin: { number: string }): TemplatePin | undefined =>
  templateOf(node)?.pins.find((p) => p.number === pin.number);

export function findTemplate(templateId: string): NodeTemplate {
  const found = ALL_TEMPLATES.find((t) => t.templateId === templateId);
  if (!found) throw new Error(`Peça desconhecida na biblioteca: ${templateId}`);
  return found;
}
