import { create } from 'zustand';
import { NodeTemplate, templateOf } from '../catalog';
import { uid } from '../engine/ids';
import { HarnessNode } from '../types/harness';

const LIBRARY_KEY = 'garagem_harness_cad_minhas_pecas';

/** Peça guardada pela pessoa, disponível em todos os projetos. */
export interface CustomPart {
  id: string;
  template: NodeTemplate;
}

const isPart = (v: unknown): v is CustomPart => {
  const t = (v as CustomPart | null)?.template;
  return typeof (v as CustomPart | null)?.id === 'string' && typeof t?.name === 'string' && Array.isArray(t.pins);
};

function load(): CustomPart[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(LIBRARY_KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter(isPart) : [];
  } catch {
    return [];
  }
}

interface LibraryState {
  parts: CustomPart[];
  /** false quando o navegador não teve espaço para guardar. */
  savePart: (node: HarnessNode, name: string, photo?: string) => boolean;
  deletePart: (id: string) => void;
  /** Peças de um backup, sem repetir as que já existem. */
  mergeParts: (parts: unknown) => number;
}

export const useLibraryStore = create<LibraryState>((set, get) => {
  const store = (parts: CustomPart[]): boolean => {
    try {
      localStorage.setItem(LIBRARY_KEY, JSON.stringify(parts));
    } catch {
      return false;
    }
    set({ parts });
    return true;
  };
  return {
    parts: load(),
    savePart: (node, name, photo) => {
      const origin = templateOf(node);
      const template: NodeTemplate = {
        // Mantém a origem: é por ela que o simulador conhece as chaves da peça.
        templateId: node.templateId ?? '',
        category: 'minhas',
        codePrefix: origin?.codePrefix ?? node.code.replace(/\d+$/, '') ?? 'C',
        name,
        kind: node.kind,
        connectorFamily: node.connectorFamily ?? '',
        partNumber: node.partNumber ?? '',
        pins: node.pins.map(({ id: _id, ...pin }) => pin),
        ...(node.cavityRows ? { cavityRows: node.cavityRows } : {}),
        ...(photo ? { photo } : {}),
      };
      return store([...get().parts, { id: uid('peca'), template }]);
    },
    deletePart: (id) => void store(get().parts.filter((p) => p.id !== id)),
    mergeParts: (incoming) => {
      const known = new Set(get().parts.map((p) => p.id));
      const fresh = Array.isArray(incoming) ? incoming.filter(isPart).filter((p) => !known.has(p.id)) : [];
      return fresh.length > 0 && store([...get().parts, ...fresh]) ? fresh.length : 0;
    },
  };
});

/** Reduz a foto para caber no espaço do navegador: cerca de 30 KB. */
export async function shrinkPhoto(file: File, maxSide = 420): Promise<string> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas.toDataURL('image/jpeg', 0.75);
}
