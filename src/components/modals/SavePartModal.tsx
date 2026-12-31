import { Camera, Save } from 'lucide-react';
import React, { useState } from 'react';
import { shrinkPhoto, useLibraryStore } from '../../store/useLibraryStore';
import { useUiStore } from '../../store/useUiStore';
import { HarnessNode } from '../../types/harness';
import { Modal } from '../ui/Modal';

export const SavePartModal: React.FC<{ node: HarnessNode; onClose: () => void }> = ({ node, onClose }) => {
  const savePart = useLibraryStore((s) => s.savePart);
  const toast = useUiStore((s) => s.toast);
  const [name, setName] = useState(node.name);
  const [photo, setPhoto] = useState<string>();
  return (
    <Modal title="Guardar em Minhas peças" onClose={onClose}>
      <p className="muted">A peça fica disponível em todos os projetos deste navegador e entra no backup.</p>
      <label>
        Nome
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      {photo && <img className="part-photo" src={photo} alt="Foto da peça" />}
      <label className="btn small file-button">
        <Camera size={15} /> {photo ? 'Trocar foto' : 'Pôr foto (opcional)'}
        <input
          type="file"
          accept="image/*"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
              setPhoto(await shrinkPhoto(file));
            } catch {
              toast('Não foi possível abrir essa imagem. Use JPG ou PNG.', { tone: 'error' });
            }
          }}
        />
      </label>
      <button
        className="btn primary"
        disabled={!name.trim()}
        onClick={() => {
          if (savePart(node, name.trim(), photo)) {
            toast(`"${name.trim()}" está em Minhas peças.`);
            onClose();
          } else toast('Faltou espaço no navegador. Tente sem a foto.', { tone: 'error' });
        }}
      >
        <Save size={16} /> Guardar
      </button>
    </Modal>
  );
};
