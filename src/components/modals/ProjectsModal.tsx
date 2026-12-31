import { Bike, Car, Copy, Download, Trash2, Upload } from 'lucide-react';
import React, { useRef, useState } from 'react';
import { useHarnessStore } from '../../store/useHarnessStore';
import { useUiStore } from '../../store/useUiStore';
import { VehicleType } from '../../types/harness';
import { startProject } from '../actions';
import { exportAllProjects, exportProject, importProjectFile } from '../files';
import { plural } from '../../format';
import { ConfirmButton } from '../ui/ConfirmButton';
import { Modal } from '../ui/Modal';

export const ProjectsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const projects = useHarnessStore((s) => s.projects);
  const activeId = useHarnessStore((s) => s.activeProjectId);
  const { selectProject, deleteProject, duplicateActiveProject } = useHarnessStore.getState();
  const resetVisit = useUiStore((s) => s.resetVisit);
  const fileInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [vehicle, setVehicle] = useState<VehicleType>('moto');

  const create = (kind: 'empty' | 'sample' | 'speeduino' | 'guide') => {
    startProject(kind, name, vehicle);
    onClose();
  };

  return (
    <Modal title="Projetos" onClose={onClose}>
      <ul className="project-list">
        {projects.map((p) => (
          <li key={p.id} className={p.id === activeId ? 'active' : ''}>
            <button
              className="project-open"
              onClick={() => {
                if (p.id !== activeId) {
                  selectProject(p.id);
                  resetVisit();
                }
                onClose();
              }}
            >
              {p.vehicleType === 'moto' ? <Bike size={18} /> : <Car size={18} />}
              <span>
                <strong>{p.name}</strong>
                <small>
                  {plural(p.nodes.length, 'peça', 'peças')}, {plural(p.wires.length, 'fio', 'fios')}
                  {p.id === activeId && ', aberto agora'}
                </small>
              </span>
            </button>
            {projects.length > 1 && (
              <ConfirmButton
                className="btn icon danger"
                aria-label={`Excluir ${p.name}`}
                question="Excluir de vez?"
                onConfirm={() => deleteProject(p.id)}
              >
                <Trash2 size={15} />
              </ConfirmButton>
            )}
          </li>
        ))}
      </ul>

      <div className="button-row">
        <button className="btn small" onClick={duplicateActiveProject}>
          <Copy size={14} /> Duplicar o aberto
        </button>
        <button className="btn small" onClick={exportProject}>
          <Download size={14} /> Baixar o aberto
        </button>
        <button className="btn small" onClick={exportAllProjects}>
          <Download size={14} /> Backup de todos
        </button>
        <button className="btn small" onClick={() => fileInput.current?.click()}>
          <Upload size={14} /> Abrir arquivo
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file && (await importProjectFile(file))) onClose();
          }}
        />
      </div>

      <section className="new-project">
        <h3>Novo projeto</h3>
        <div className="form-grid">
          <label>
            Nome
            <input type="text" value={name} placeholder="Ex.: Chicote da CG 150" onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            Veículo
            <select value={vehicle} onChange={(e) => setVehicle(e.target.value as VehicleType)}>
              <option value="moto">Moto</option>
              <option value="carro">Carro</option>
            </select>
          </label>
        </div>
        <div className="button-row">
          <button className="btn primary" onClick={() => create('empty')}>
            Começar vazio
          </button>
          <button className="btn" onClick={() => create('sample')}>
            Abrir um exemplo pronto
          </button>
          <button className="btn" onClick={() => create('speeduino')}>
            Exemplo com Speeduino
          </button>
          <button className="btn" onClick={() => create('guide')}>
            Fazer a aula guiada
          </button>
        </div>
      </section>
    </Modal>
  );
};
