import { ArrowRight, Minus, Pencil, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { Change, compareProjects } from '../../engine/compare';
import { uid } from '../../engine/ids';
import { MAX_SNAPSHOTS } from '../../engine/project';
import { plural } from '../../format';
import { useProject } from '../../store/derived';
import { useHarnessStore } from '../../store/useHarnessStore';
import { useUiStore } from '../../store/useUiStore';
import { HarnessProject, ProjectSnapshot } from '../../types/harness';
import { toastWithUndo } from '../actions';
import { ConfirmButton } from '../ui/ConfirmButton';
import { EmptyState, Page } from '../ui/Page';

const NOW = 'now';
const KIND = {
  added: { label: 'Entrou', Icon: Plus },
  removed: { label: 'Saiu', Icon: Minus },
  changed: { label: 'Mudou', Icon: Pencil },
};
const GROUPS: Change['group'][] = ['Fios', 'Pinos e fusíveis', 'Peças', 'Ramos'];
const when = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

const withoutSnapshots = (project: HarnessProject): ProjectSnapshot['data'] => {
  const { snapshots: _snapshots, ...data } = project;
  return data;
};

export const VersionsTab: React.FC = () => {
  const project = useProject();
  const update = useHarnessStore((s) => s.updateProject);
  const toast = useUiStore((s) => s.toast);
  const snapshots = project.snapshots ?? [];
  const [name, setName] = useState('');
  const [beforeId, setBefore] = useState('');
  const [afterId, setAfter] = useState(NOW);

  const newest = snapshots[snapshots.length - 1];
  const before = snapshots.find((s) => s.id === beforeId) ?? newest;
  const after = snapshots.find((s) => s.id === afterId);
  const changes = useMemo(
    () => (before ? compareProjects(before.data, after?.data ?? project) : []),
    [before, after, project]
  );

  return (
    <Page
      title="Versões guardadas"
      intro="Guarde como o chicote está hoje. Depois, veja exatamente quais fios, pinos e fusíveis mudaram."
      actions={
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            const snapshot: ProjectSnapshot = {
              id: uid('ver'),
              name: name.trim() || `Versão ${snapshots.length + 1}`,
              savedAt: new Date().toISOString(),
              data: withoutSnapshots(project),
            };
            update((p) => ({ ...p, snapshots: [...(p.snapshots ?? []), snapshot] }));
            setName('');
            toast(`"${snapshot.name}" guardada.`);
          }}
        >
          <input type="text" value={name} placeholder="Ex.: Como foi montado" aria-label="Nome da versão" onChange={(e) => setName(e.target.value)} />
          <button className="btn primary" disabled={snapshots.length >= MAX_SNAPSHOTS}>
            <Save size={16} /> Guardar versão
          </button>
        </form>
      }
    >
      {snapshots.length >= MAX_SNAPSHOTS && (
        <p className="note warning"><span>São no máximo {MAX_SNAPSHOTS} versões por projeto. Apague uma para guardar outra.</span></p>
      )}
      {!before ? (
        <EmptyState title="Nenhuma versão guardada" text="Um bom momento para guardar é logo depois de montar e testar o chicote." />
      ) : (
        <>
          <ul className="project-list">
            {[...snapshots].reverse().map((s) => (
              <li key={s.id}>
                <div className="version-info">
                  <strong>{s.name}</strong>
                  <small>{when(s.savedAt)}, {plural(s.data.wires.length, 'fio', 'fios')}</small>
                </div>
                <button
                  className="btn small"
                  onClick={() => {
                    update((p) => ({ ...s.data, id: p.id, name: p.name, snapshots: p.snapshots, updatedAt: p.updatedAt }));
                    toastWithUndo(`O projeto voltou para "${s.name}".`);
                  }}
                >
                  <RotateCcw size={14} /> Voltar para esta
                </button>
                <ConfirmButton
                  className="btn icon danger"
                  aria-label={`Apagar ${s.name}`}
                  question="Apagar versão?"
                  onConfirm={() => update((p) => ({ ...p, snapshots: p.snapshots?.filter((x) => x.id !== s.id) }))}
                >
                  <Trash2 size={15} />
                </ConfirmButton>
              </li>
            ))}
          </ul>
          <div className="compare-picker">
            <label>
              Comparar
              <select value={before.id} onChange={(e) => setBefore(e.target.value)}>
                {snapshots.map((s) => <option key={s.id} value={s.id}>{s.name}, {when(s.savedAt)}</option>)}
              </select>
            </label>
            <ArrowRight size={18} />
            <label>
              Com
              <select value={after ? after.id : NOW} onChange={(e) => setAfter(e.target.value)}>
                <option value={NOW}>Como está agora</option>
                {snapshots.map((s) => <option key={s.id} value={s.id}>{s.name}, {when(s.savedAt)}</option>)}
              </select>
            </label>
          </div>
          {changes.length === 0 ? (
            <EmptyState title="Nada mudou" text="As duas versões têm as mesmas peças, fios, pinos e fusíveis." />
          ) : (
            GROUPS.map((group) => {
              const items = changes.filter((c) => c.group === group);
              return items.length > 0 ? (
                <section key={group} className="card">
                  <h2>{group} <span className="count">{items.length}</span></h2>
                  <ul className="changes">
                    {items.map((c, i) => {
                      const { label, Icon } = KIND[c.kind];
                      return (
                        <li key={i} className={c.kind}>
                          <span className="change-kind"><Icon size={14} /> {label}</span>
                          <div>
                            <strong>{c.subject}</strong>
                            {c.details.map((d) => <span key={d}>{d}</span>)}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ) : null;
            })
          )}
        </>
      )}
    </Page>
  );
};
