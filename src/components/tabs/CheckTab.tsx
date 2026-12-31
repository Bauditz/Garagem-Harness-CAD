import { ShieldCheck } from 'lucide-react';
import React from 'react';
import { getIssues, useProject } from '../../store/derived';
import { useUiStore } from '../../store/useUiStore';
import { DrcIssue } from '../../types/harness';
import { IssueCard } from '../IssueCard';
import { HelpTip } from '../ui/HelpTip';
import { EmptyState, Page } from '../ui/Page';

const GROUPS: Array<{ severity: DrcIssue['severity']; title: string }> = [
  { severity: 'error', title: 'Resolva antes de montar' },
  { severity: 'warning', title: 'Vale revisar' },
  { severity: 'info', title: 'Para saber' },
];

export const CheckTab: React.FC = () => {
  const project = useProject();
  const issues = getIssues(project);
  const setTab = useUiStore((s) => s.setTab);

  return (
    <Page
      title={<>Conferência <HelpTip term="drc" /></>}
      intro="O app revisa o desenho a cada mudança. Cada aviso explica o motivo e como resolver."
    >
      {project.wires.length === 0 ? (
        <EmptyState title="Ainda não há o que conferir" text="Ligue o primeiro fio no esquemático e volte aqui.">
          <button className="btn primary" onClick={() => setTab('schematic')}>
            Ir para o esquemático
          </button>
        </EmptyState>
      ) : issues.length === 0 ? (
        <EmptyState
          title="Nenhum problema encontrado"
          text="Fusíveis, bitolas e ligações passaram em todas as regras. A conferência não substitui o teste com multímetro depois de montar."
        >
          <ShieldCheck size={32} className="ok-icon" />
        </EmptyState>
      ) : (
        GROUPS.map(({ severity, title }) => {
          const items = issues.filter((i) => i.severity === severity);
          return items.length > 0 ? (
            <section key={severity} className="issue-group">
              <h2>
                {title} <span className="count">{items.length}</span>
              </h2>
              <div className="issue-list">
                {items.map((i) => (
                  <IssueCard key={i.id} issue={i} />
                ))}
              </div>
            </section>
          ) : null;
        })
      )}
      <p className="footnote">
        Os limites de corrente são para fio dentro de um chicote, em área quente. Por isso são menores que os de tabelas de fio ao ar livre.
      </p>
    </Page>
  );
};
