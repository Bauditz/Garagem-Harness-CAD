import { BookmarkPlus, Plug, Plus, Trash2, X } from 'lucide-react';
import React, { useState } from 'react';
import { templateOf } from '../../catalog';
import { CIRCUIT_TYPE_LABELS } from '../../catalog/colors';
import { CONNECTOR_FAMILIES, familyOf } from '../../catalog/families';
import { SOURCES } from '../../catalog/verified';
import { STANDARD_FUSES_A } from '../../engine/electrical';
import { getIssues, useProject } from '../../store/derived';
import { useHarnessStore } from '../../store/useHarnessStore';
import { useUiStore } from '../../store/useUiStore';
import { CircuitType, HarnessNode, Pin } from '../../types/harness';
import { deleteNodeWithUndo, toastWithUndo } from '../actions';
import { decimal, plural } from '../../format';
import { IssueCard } from '../IssueCard';
import { SavePartModal } from '../modals/SavePartModal';
import { NameField } from '../ui/Fields';
import { HelpTip } from '../ui/HelpTip';

const PinRow: React.FC<{ node: HarnessNode; pin: Pin; wireCount: number }> = ({ node, pin, wireCount }) => {
  const { updatePin, deletePin } = useHarnessStore.getState();
  const patch = (change: Partial<Pin>) => updatePin(node.id, pin.id, change);
  return (
    <li className="pin-editor">
      <NameField className="pin-number" aria-label={`Número do pino ${pin.number}`} value={pin.number} onChange={(number) => patch({ number })} />
      <NameField aria-label={`Nome do pino ${pin.number}`} value={pin.label} onChange={(label) => patch({ label })} />
      <button
        className="btn icon danger"
        aria-label={`Apagar o pino ${pin.number}`}
        title="Apagar pino"
        onClick={() => {
          deletePin(node.id, pin.id);
          toastWithUndo(`Pino ${pin.number} apagado${wireCount ? `, com ${plural(wireCount, 'fio', 'fios')}` : ''}.`);
        }}
      >
        <Trash2 size={14} />
      </button>
      <select
        aria-label={`Função do pino ${pin.number}`}
        value={pin.role ?? ''}
        onChange={(e) => patch({ role: (e.target.value || undefined) as CircuitType | undefined })}
      >
        <option value="">Sem função definida</option>
        {Object.entries(CIRCUIT_TYPE_LABELS).map(([key, meta]) => (
          <option key={key} value={key}>
            {meta.label}
          </option>
        ))}
      </select>
      {node.kind === 'fusebox' && (
        <select
          aria-label={`Fusível do pino ${pin.number}`}
          value={pin.fuseA ?? ''}
          onChange={(e) => patch({ fuseA: Number(e.target.value) || undefined })}
        >
          <option value="">Sem fusível</option>
          {[...new Set([...STANDARD_FUSES_A, ...(pin.fuseA ? [pin.fuseA] : [])])]
            .sort((a, b) => a - b)
            .map((a) => (
              <option key={a} value={a}>
                Fusível {decimal(a)} A
              </option>
            ))}
        </select>
      )}
    </li>
  );
};

export const NodeInspector: React.FC<{ node: HarnessNode }> = ({ node }) => {
  const project = useProject();
  const { updateNode, addPin } = useHarnessStore.getState();
  const { select, setTab } = useUiStore.getState();
  const [saving, setSaving] = useState(false);
  const issues = getIssues(project).filter((i) => i.nodeId === node.id);
  const wiresAt = (pinId: string) =>
    project.wires.filter((w) => w.fromPinId === pinId || w.toPinId === pinId).length;
  const housings = familyOf(node)?.data?.housings.filter((h) => h.ways === node.pins.length) ?? [];
  const { notes, source } = templateOf(node) ?? {};
  const knownFamily = CONNECTOR_FAMILIES.some((f) => f.id === node.connectorFamily);

  return (
    <aside className="inspector" aria-label="Detalhes da peça">
      <header>
        <h2>{node.name}</h2>
        <button className="btn icon" onClick={() => select(null)} aria-label="Fechar detalhes">
          <X size={16} />
        </button>
      </header>

      {issues.map((i) => (
        <IssueCard key={i.id} issue={i} compact />
      ))}

      {notes && (
        <details className="part-notes" open>
          <summary>Antes de ligar</summary>
          <ul>
            {notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
          {source && (
            <a href={SOURCES[source].url} target="_blank" rel="noreferrer">
              {SOURCES[source].title}
            </a>
          )}
        </details>
      )}

      <div className="form-grid code-name">
        <label>
          Código
          <NameField value={node.code} onChange={(code) => updateNode(node.id, { code })} />
        </label>
        <label>
          Nome
          <NameField value={node.name} onChange={(name) => updateNode(node.id, { name })} />
        </label>
      </div>
      <label>
        Tipo de conector
        <select value={node.connectorFamily ?? ''} onChange={(e) => updateNode(node.id, { connectorFamily: e.target.value })}>
          {!knownFamily && <option value={node.connectorFamily ?? ''}>{node.connectorFamily ?? 'Não definido'}</option>}
          {CONNECTOR_FAMILIES.map((f) => (
            <option key={f.id} value={f.id}>
              {f.id}
            </option>
          ))}
        </select>
      </label>
      {housings.length > 0 && (
        <label>
          Carcaça, macho ou fêmea
          <select
            value={housings.some((h) => h.pn === node.partNumber) ? node.partNumber : ''}
            onChange={(e) => updateNode(node.id, { partNumber: e.target.value })}
          >
            <option value="">Escolha para confirmar os terminais</option>
            {housings.map((h) => (
              <option key={h.pn} value={h.pn}>
                {h.pn}, {h.contactGender === 'socket' ? 'terminais fêmea' : 'terminais macho'}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Código da peça (part number)
        <input
          type="text"
          value={node.partNumber ?? ''}
          placeholder="Opcional"
          onChange={(e) => updateNode(node.id, { partNumber: e.target.value })}
        />
      </label>
      {node.kind !== 'splice' && node.pins.length > 1 && (
        <button
          className="btn small"
          onClick={() => setTab('connectors')}
        >
          <Plug size={14} /> Ver o conector de frente
        </button>
      )}

      <h3>
        Pinos {node.kind === 'fusebox' && <HelpTip term="fuse" />}
        {node.kind === 'relay' && <HelpTip term="relay" />}
        {node.kind === 'splice' && <HelpTip term="splice" />}
      </h3>
      <ul className="pin-editors">
        {node.pins.map((pin) => (
          <PinRow key={pin.id} node={node} pin={pin} wireCount={wiresAt(pin.id)} />
        ))}
      </ul>
      <button className="btn small" onClick={() => addPin(node.id)}>
        <Plus size={14} /> Acrescentar pino
      </button>
      <button className="btn small" onClick={() => setSaving(true)}>
        <BookmarkPlus size={14} /> Guardar em Minhas peças
      </button>
      {saving && <SavePartModal node={node} onClose={() => setSaving(false)} />}
      <button className="btn danger" onClick={() => deleteNodeWithUndo(node.id)}>
        <Trash2 size={15} /> Apagar peça
      </button>
    </aside>
  );
};
