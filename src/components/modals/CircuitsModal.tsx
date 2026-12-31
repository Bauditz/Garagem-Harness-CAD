import { AlertTriangle, Info, Plus } from 'lucide-react';
import React, { useState } from 'react';
import { READY_CIRCUITS } from '../../catalog/circuits';
import { insertReadyCircuit, sizeReadyCircuit } from '../../engine/edit';
import { decimal } from '../../format';
import { useProject } from '../../store/derived';
import { useHarnessStore } from '../../store/useHarnessStore';
import { toastWithUndo } from '../actions';
import { NumberField } from '../ui/Fields';
import { Modal } from '../ui/Modal';

export const CircuitsModal: React.FC<{ onClose: () => void; onAdded: () => void }> = ({ onClose, onAdded }) => {
  const project = useProject();
  const [circuit, setCircuit] = useState(READY_CIRCUITS[0]);
  const [loadW, setLoad] = useState(circuit.loadW);
  const [lengthMm, setLength] = useState(circuit.lengthMm);
  const sizing = sizeReadyCircuit(project, { loadW, lengthMm });

  return (
    <Modal title="Circuitos prontos" wide onClose={onClose}>
      <div className="circuit-picker">
        <div className="circuit-list" role="group" aria-label="Circuito">
          {READY_CIRCUITS.map((c) => (
            <button
              key={c.id}
              className="template"
              aria-pressed={c.id === circuit.id}
              onClick={() => {
                setCircuit(c);
                setLoad(c.loadW);
                setLength(c.lengthMm);
              }}
            >
              <span>
                <strong>{c.name}</strong>
                <small>{c.description}</small>
              </span>
            </button>
          ))}
        </div>
        <div className="circuit-options">
          <label>
            Potência (W)
            <NumberField value={loadW} min={1} onChange={setLoad} />
            <small>{circuit.loadHelp}</small>
          </label>
          <label>
            Comprimento de cada fio (mm)
            <NumberField value={lengthMm} min={50} onChange={setLength} />
            <small>Dá para ajustar fio por fio depois.</small>
          </label>
          {sizing.ok ? (
            <p>
              A carga puxa {decimal(loadW / project.systemVoltage)} A. O app vai usar fusível de{' '}
              <strong>{decimal(sizing.recommendedFuseA)} A</strong> e fio principal de{' '}
              <strong>{decimal(sizing.recommendedGauge.mm2, 2)} mm²</strong>.
            </p>
          ) : (
            <p className="note error" role="alert">
              <AlertTriangle size={17} /> <span>{sizing.message}</span>
            </p>
          )}
          {circuit.note && (
            <p className="note">
              <Info size={17} /> <span>{circuit.note}</span>
            </p>
          )}
          <button
            className="btn primary"
            disabled={!sizing.ok}
            onClick={() => {
              const store = useHarnessStore.getState();
              store.updateProject((p) => insertReadyCircuit(p, circuit, { loadW, lengthMm }));
              toastWithUndo(`Circuito "${circuit.name}" colocado no desenho.`);
              onClose();
              onAdded();
            }}
          >
            <Plus size={16} /> Colocar no desenho
          </button>
        </div>
      </div>
    </Modal>
  );
};
