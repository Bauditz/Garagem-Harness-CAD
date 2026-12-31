import { ClipboardPaste, Plus, Star, Trash2, X } from 'lucide-react';
import React, { useState } from 'react';
import { CIRCUIT_TYPE_LABELS } from '../../catalog/colors';
import { PinRef } from '../../engine/edit';
import { WIRE_GAUGES } from '../../engine/electrical';
import { getAnalysis, useProject } from '../../store/derived';
import { useHarnessStore } from '../../store/useHarnessStore';
import { useUiStore } from '../../store/useUiStore';
import { CircuitType, InsulationType } from '../../types/harness';
import { deleteWireWithUndo } from '../actions';
import { decimal } from '../../format';
import { INSULATION_LABELS } from '../schematic/WireInspector';
import { ImportModal } from '../modals/ImportModal';
import { NameField, NumberField } from '../ui/Fields';
import { HelpTip } from '../ui/HelpTip';
import { EmptyState, Page } from '../ui/Page';
import { WireColorButton } from '../ui/WireColor';

const PinSelect: React.FC<{ label: string; value: string; onChange: (value: string) => void }> = ({
  label,
  value,
  onChange,
}) => (
  <label>
    {label}
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Escolha o pino</option>
      {useProject().nodes.map((n) => (
        <optgroup key={n.id} label={`${n.code}, ${n.name}`}>
          {n.pins.map((p) => (
            <option key={p.id} value={`${n.id}|${p.id}`}>
              {n.code}:{p.number} {p.label}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  </label>
);

const toRef = (value: string): PinRef => {
  const [nodeId, pinId] = value.split('|');
  return { nodeId, pinId };
};

const NewWireForm: React.FC = () => {
  const connect = useHarnessStore((s) => s.connect);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const ready = from && to && from !== to;
  return (
    <form
      className="new-wire"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        connect(toRef(from), toRef(to));
        setTo('');
      }}
    >
      <PinSelect label="De" value={from} onChange={setFrom} />
      <PinSelect label="Para" value={to} onChange={setTo} />
      <button className="btn primary" disabled={!ready}>
        <Plus size={16} /> Ligar fio
      </button>
    </form>
  );
};

const Favorites: React.FC = () => {
  const favorites = useProject().favoriteColors;
  const { addFavoriteColor, removeFavoriteColor } = useHarnessStore.getState();
  const [hex, setHex] = useState('#14b8a6');
  const [name, setName] = useState('');
  return (
    <div className="favorites">
      <span className="dots-label">
        <Star size={14} /> Cores favoritas
      </span>
      {favorites.map((c) => (
        <span key={c.hex} className="color-pill">
          <i style={{ background: c.hex }} /> {c.name}
          <button onClick={() => removeFavoriteColor(c.hex)} aria-label={`Tirar ${c.name} das favoritas`}>
            <X size={12} />
          </button>
        </span>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          addFavoriteColor({ name: name.trim() || hex.toUpperCase(), hex });
          setName('');
        }}
      >
        <input type="color" value={hex} aria-label="Cor" onChange={(e) => setHex(e.target.value)} />
        <input type="text" value={name} placeholder="Nome da cor" aria-label="Nome da cor" onChange={(e) => setName(e.target.value)} />
        <button className="btn small">Guardar</button>
      </form>
    </div>
  );
};

export const ConnectionsTab: React.FC = () => {
  const project = useProject();
  const updateWire = useHarnessStore((s) => s.updateWire);
  const reveal = useUiStore((s) => s.reveal);
  const { rows } = getAnalysis(project);
  const [importing, setImporting] = useState(false);

  return (
    <Page
      title="Tabela de fios"
      intro="Todos os fios em uma lista. O que você muda aqui vale para o desenho, o corte e as compras."
      actions={
        <button className="btn" onClick={() => setImporting(true)}>
          <ClipboardPaste size={16} /> Importar do Excel
        </button>
      }
    >
      {importing && <ImportModal onClose={() => setImporting(false)} />}
      <NewWireForm />
      <Favorites />
      {rows.length === 0 ? (
        <EmptyState title="Nenhum fio ainda" text="Escolha dois pinos acima ou clique neles no esquemático." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Etiqueta</th>
                <th>De → Para</th>
                <th>Bitola <HelpTip term="gauge" /></th>
                <th>Capa</th>
                <th>Cor</th>
                <th>Corrente (A)</th>
                <th>Função</th>
                <th>Ramo <HelpTip term="branch" /></th>
                <th>Medida (mm)</th>
                <th aria-label="Apagar" />
              </tr>
            </thead>
            <tbody>
              {rows.map(({ wire: w, from, to, branch }) => (
                <tr key={w.id}>
                  <td className="wide-cell">
                    <NameField aria-label="Etiqueta" value={w.label} onChange={(label) => updateWire(w.id, { label })} />
                  </td>
                  <td>
                    <button className="link" title="Mostrar no desenho" onClick={() => reveal({ kind: 'wire', id: w.id })}>
                      {from.ref} → {to.ref}
                    </button>
                  </td>
                  <td>
                    <select aria-label="Bitola" value={w.gaugeMm2} onChange={(e) => updateWire(w.id, { gaugeMm2: Number(e.target.value) })}>
                      {WIRE_GAUGES.map((g) => (
                        <option key={g.mm2} value={g.mm2}>
                          {decimal(g.mm2, 2)} mm² (≈ {g.awg})
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <select aria-label="Capa" value={w.insulation} onChange={(e) => updateWire(w.id, { insulation: e.target.value as InsulationType })}>
                      {Object.entries(INSULATION_LABELS).map(([key, label]) => (
                        <option key={key} value={key}>{label}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <WireColorButton wire={w} />
                  </td>
                  <td>
                    <NumberField aria-label="Corrente" value={w.expectedCurrentA} onChange={(v) => updateWire(w.id, { expectedCurrentA: v })} />
                  </td>
                  <td>
                    <select aria-label="Função" value={w.circuitType} onChange={(e) => updateWire(w.id, { circuitType: e.target.value as CircuitType })}>
                      {Object.entries(CIRCUIT_TYPE_LABELS).map(([key, meta]) => (
                        <option key={key} value={key}>{meta.label}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <select aria-label="Ramo" value={w.branchId} onChange={(e) => updateWire(w.id, { branchId: e.target.value })}>
                      {!branch && <option value={w.branchId}>Escolha</option>}
                      {project.branches.map((b) => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <NumberField aria-label="Medida" value={w.lengthMm} min={1} onChange={(v) => updateWire(w.id, { lengthMm: v })} />
                  </td>
                  <td>
                    <button className="btn icon danger" aria-label={`Apagar ${w.label}`} title="Apagar fio" onClick={() => deleteWireWithUndo(w.id)}>
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Page>
  );
};
