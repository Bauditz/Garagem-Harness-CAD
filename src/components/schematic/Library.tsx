import { CircuitBoard, Plus, Search, Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import { ALL_TEMPLATES, NodeTemplate, TEMPLATE_CATEGORIES, TemplateCategory } from '../../catalog';
import { useLibraryStore } from '../../store/useLibraryStore';
import { CircuitsModal } from '../modals/CircuitsModal';
import { ConfirmButton } from '../ui/ConfirmButton';

const plain = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

interface LibraryProps {
  onAdd: (tpl: NodeTemplate) => void;
  onCircuitAdded: () => void;
}

export const Library: React.FC<LibraryProps> = ({ onAdd, onCircuitAdded }) => {
  const custom = useLibraryStore((s) => s.parts);
  const deletePart = useLibraryStore((s) => s.deletePart);
  const [category, setCategory] = useState<TemplateCategory>('basico');
  const [query, setQuery] = useState('');
  const [showCircuits, setShowCircuits] = useState(false);
  const search = plain(query.trim());
  const all = [
    ...custom.map((p) => ({ key: p.id, customId: p.id, tpl: p.template })),
    ...ALL_TEMPLATES.map((tpl) => ({ key: tpl.templateId, customId: null, tpl })),
  ];
  const items = all.filter(({ tpl: t }) =>
    search
      ? plain(`${t.name} ${t.connectorFamily} ${t.partNumber} ${t.description ?? ''}`).includes(search)
      : t.category === category
  );

  return (
    <aside className="library" aria-label="Biblioteca de peças">
      <button className="btn" onClick={() => setShowCircuits(true)}>
        <CircuitBoard size={16} /> Circuitos prontos
      </button>
      <label className="search">
        <Search size={15} />
        <input
          type="search"
          value={query}
          placeholder="Procurar peça"
          aria-label="Procurar peça"
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {!search && (
        <div className="chips">
          {TEMPLATE_CATEGORIES.map((c) => (
            <button key={c.id} className="chip" aria-pressed={category === c.id} onClick={() => setCategory(c.id)}>
              {c.label}
            </button>
          ))}
        </div>
      )}
      <div className="template-list">
        {items.map(({ key, customId, tpl: t }) => (
          <div key={key} className="template-row">
            <button className="template" onClick={() => onAdd(t)}>
              {t.photo && <img src={t.photo} alt="" />}
              <span>
                <strong>{t.name}</strong>
                <small>
                  {t.description ?? [t.connectorFamily, `${t.pins.length} pinos`].filter(Boolean).join(', ')}
                </small>
              </span>
              <Plus size={16} />
            </button>
            {customId && (
              <ConfirmButton
                className="btn icon danger"
                aria-label={`Apagar ${t.name} das minhas peças`}
                question="Apagar?"
                onConfirm={() => deletePart(customId)}
              >
                <Trash2 size={14} />
              </ConfirmButton>
            )}
          </div>
        ))}
        {items.length === 0 && (
          <p className="muted">
            {!search && category === 'minhas'
              ? 'Clique em uma peça do desenho e use "Guardar em Minhas peças" para reaproveitá-la em outros projetos.'
              : 'Nenhuma peça com esse nome.'}
          </p>
        )}
      </div>
      {showCircuits && <CircuitsModal onClose={() => setShowCircuits(false)} onAdded={onCircuitAdded} />}
    </aside>
  );
};
