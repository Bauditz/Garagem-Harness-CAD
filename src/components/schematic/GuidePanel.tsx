import { GraduationCap, Plus, X } from 'lucide-react';
import React from 'react';
import { findTemplate } from '../../catalog';
import { findGuide, guideProgress, resolveTarget } from '../../learn/guide';
import { useProject } from '../../store/derived';
import { useHarnessStore } from '../../store/useHarnessStore';
import { useUiStore } from '../../store/useUiStore';

/** Pinos que o passo atual pede para ligar, para o desenho destacá-los. */
export function useGuidePins(): ReadonlySet<string> {
  const project = useProject();
  const visited = useUiStore((s) => s.visitedTabs);
  const guide = findGuide(project.guideId);
  const action = guide && guideProgress(guide, project, visited).current?.action;
  if (action?.kind !== 'connect') return new Set();
  return new Set(
    [resolveTarget(project, action.from), resolveTarget(project, action.to)].flatMap((t) => (t ? [t.pinId] : []))
  );
}

export const GuidePanel: React.FC = () => {
  const project = useProject();
  const visited = useUiStore((s) => s.visitedTabs);
  const setTab = useUiStore((s) => s.setTab);
  const { addNode, endGuide } = useHarnessStore.getState();
  const guide = findGuide(project.guideId);
  if (!guide) return null;

  const { current, doneCount } = guideProgress(guide, project, visited);
  const total = guide.steps.length;

  return (
    <section className="guide-panel" aria-live="polite">
      <div className="guide-progress">
        <GraduationCap size={18} />
        <span>
          {guide.name}: {current ? `passo ${doneCount + 1} de ${total}` : 'concluído'}
        </span>
        <progress max={total} value={doneCount} />
        <button className="btn icon" onClick={endGuide} title="Sair da aula" aria-label="Sair da aula">
          <X size={15} />
        </button>
      </div>
      {current ? (
        <div className="guide-step">
          <div>
            <h2>{current.title}</h2>
            <p>{current.text}</p>
            <p className="why">
              <strong>Por quê?</strong> {current.why}
            </p>
          </div>
          {current.action.kind === 'add' && (
            <button
              className="btn primary"
              onClick={() => {
                const a = current.action;
                if (a.kind === 'add') addNode(findTemplate(a.templateId), { x: a.x, y: a.y });
              }}
            >
              <Plus size={16} /> {current.action.label}
            </button>
          )}
          {current.action.kind === 'goto' && (
            <button
              className="btn primary"
              onClick={() => current.action.kind === 'goto' && setTab(current.action.tab)}
            >
              {current.action.label}
            </button>
          )}
        </div>
      ) : (
        <div className="guide-step">
          <div>
            <h2>Seu primeiro circuito está pronto</h2>
            <p>Agora é cortar, crimpar e testar. As telas de Montar mostram cada fio, na ordem.</p>
          </div>
          <button className="btn primary" onClick={() => setTab('cutlist')}>
            Ir para a Lista de corte
          </button>
        </div>
      )}
    </section>
  );
};
