import { AlertTriangle, Info, OctagonAlert, Wrench } from 'lucide-react';
import React from 'react';
import { toastWithUndo } from './actions';
import { useHarnessStore } from '../store/useHarnessStore';
import { useUiStore } from '../store/useUiStore';
import { DrcIssue } from '../types/harness';

const ICON = { error: OctagonAlert, warning: AlertTriangle, info: Info };

export const IssueCard: React.FC<{ issue: DrcIssue; compact?: boolean }> = ({ issue, compact }) => {
  const applyFix = useHarnessStore((s) => s.applyFix);
  const { reveal } = useUiStore.getState();
  const Icon = ICON[issue.severity];
  const { fix } = issue;
  return (
    <article className={`issue ${issue.severity}`}>
      <h3>
        <Icon size={17} /> {issue.title}
      </h3>
      <p>{issue.message}</p>
      <p>
        <strong>Por que importa:</strong> {issue.why}
      </p>
      <p>
        <strong>Como resolver:</strong> {issue.howTo}
      </p>
      <div className="button-row">
        {fix && (
          <button
            className="btn small primary"
            onClick={() => {
              applyFix(fix);
              toastWithUndo(`Feito: ${fix.label}.`);
            }}
          >
            <Wrench size={14} /> {fix.label}
          </button>
        )}
        {!compact && (issue.wireId || issue.nodeId) && (
          <button
            className="btn small"
            onClick={() =>
              reveal(issue.wireId ? { kind: 'wire', id: issue.wireId } : { kind: 'node', id: issue.nodeId! })
            }
          >
            Mostrar no desenho
          </button>
        )}
      </div>
    </article>
  );
};
