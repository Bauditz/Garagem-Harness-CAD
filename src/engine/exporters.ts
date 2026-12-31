import { HarnessProject } from '../types/harness';
import { HarnessAnalysis } from './analysis';
import { Bom } from './bom';

export function safeFileName(name: string): string {
  return (
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'projeto'
  );
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Alguns navegadores só leem o arquivo depois do clique.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

type Cell = string | number;

/** CSV que o Excel em português abre direto: ponto e vírgula, vírgula decimal e acentos. */
export function toCsv(rows: Cell[][]): string {
  const cell = (value: Cell) => {
    if (typeof value === 'number') return String(value).replace('.', ',');
    // "+12V" e "-1" seriam lidos como fórmula; o espaço mantém o texto.
    const safe = /^[=+\-@\t]/.test(value) ? ` ${value}` : value;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  return '\uFEFF' + rows.map((r) => r.map(cell).join(';')).join('\r\n');
}

export function cutListCsv(analysis: HarnessAnalysis): string {
  return toCsv([
    ['Etiqueta', 'De', 'Para', 'Bitola (mm²)', 'AWG', 'Isolação', 'Cor', 'Listra', 'Ramo', 'Camada', 'Medida (mm)', 'Cortar com (mm)'],
    ...analysis.rows.map((r) => [
      r.wire.label,
      r.from.ref,
      r.to.ref,
      r.wire.gaugeMm2,
      r.awg,
      r.wire.insulation.toUpperCase(),
      r.wire.baseColorName,
      r.wire.stripeColorName ?? 'Liso',
      r.branch?.name ?? 'Sem ramo',
      r.layerIndex === 0 ? 'Núcleo' : `Camada ${r.layerIndex}`,
      r.wire.lengthMm,
      r.cutMm,
    ]),
  ]);
}

export function bomCsv(bom: Bom): string {
  return toCsv([
    ['Categoria', 'Item', 'Observação', 'Quantidade', 'Unidade', 'Preço unitário (R$)', 'Subtotal (R$)'],
    ...bom.rows.map((r) => [
      r.category,
      r.description,
      r.detail ?? '',
      r.qty,
      r.unit,
      r.unitPrice ?? '',
      r.unitPrice === null ? '' : Number(r.subtotal.toFixed(2)),
    ]),
  ]);
}

export function projectJson(project: HarnessProject): string {
  return JSON.stringify(project, null, 2);
}

export function backupJson(projects: HarnessProject[], customParts: unknown[] = []): string {
  return JSON.stringify({ app: 'garagem-harness-cad', exportedAt: new Date().toISOString(), projects, customParts }, null, 2);
}

/** SVG independente a partir de um desenho que está na tela. */
export function svgToFile(
  svg: SVGSVGElement,
  crop?: { x: number; y: number; width: number; height: number }
): string {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.querySelectorAll('[data-no-export]').forEach((el) => el.remove());
  const box = crop ?? svg.viewBox.baseVal;
  copy.setAttribute('viewBox', `${box.x} ${box.y} ${box.width} ${box.height}`);
  copy.setAttribute('width', String(box.width));
  copy.setAttribute('height', String(box.height));
  copy.setAttribute('font-family', 'Arial, sans-serif');
  copy.removeAttribute('class');
  copy.removeAttribute('style');
  return `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(copy)}`;
}
