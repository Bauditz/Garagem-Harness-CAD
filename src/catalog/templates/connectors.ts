import { FAMILIES } from '../verified';
import { NodeTemplate, numberedPins } from './types';

const GENDER = {
  pin: { name: 'macho', description: 'Lado com pinos.' },
  socket: { name: 'fêmea', description: 'Lado com soquetes.' },
};

/** Uma peça por carcaça conferida com o fabricante: incluir uma carcaça lá já a traz para cá. */
export const CONNECTOR_TEMPLATES: NodeTemplate[] = FAMILIES.flatMap((family) =>
  family.housings.map(
    (housing): NodeTemplate => ({
      templateId: `housing_${housing.pn}`,
      category: 'conectores',
      codePrefix: 'C',
      name: `${family.name} ${housing.ways} vias, ${GENDER[housing.contactGender].name}`,
      description: `${GENDER[housing.contactGender].description} Código ${housing.pn}.`,
      kind: 'connector',
      connectorFamily: family.name,
      partNumber: housing.pn,
      pins: numberedPins(housing.ways),
    })
  )
);
