import {
  AlertTriangle, Check, Download, FolderOpen, Loader2, Redo2, ShieldAlert, ShieldCheck, Undo2, Zap,
} from 'lucide-react';
import React from 'react';
import { getIssues, useProject } from '../store/derived';
import { useHarnessStore } from '../store/useHarnessStore';
import { useUiStore } from '../store/useUiStore';
import { exportAllProjects } from './files';
import { plural } from '../format';
import { NameField } from './ui/Fields';

const SaveStatus: React.FC = () => {
  const status = useHarnessStore((s) => s.saveStatus);
  if (status === 'error') {
    return (
      <span className="save-status error" role="alert">
        <AlertTriangle size={14} /> Não salvou
      </span>
    );
  }
  return (
    <span className="save-status">
      {status === 'saved' ? <Check size={14} /> : <Loader2 size={14} />}
      {status === 'saved' ? 'Salvo' : 'Salvando'}
    </span>
  );
};

const CheckPill: React.FC = () => {
  const issues = getIssues(useProject());
  const setTab = useUiStore((s) => s.setTab);
  const errors = issues.filter((i) => i.severity === 'error').length;
  const warnings = issues.filter((i) => i.severity === 'warning').length;
  const tone = errors ? 'error' : warnings ? 'warning' : 'ok';
  const text = errors
    ? plural(errors, 'erro', 'erros')
    : warnings
      ? plural(warnings, 'aviso', 'avisos')
      : 'Sem erros';
  return (
    <button className={`check-pill ${tone}`} onClick={() => setTab('check')} title="Abrir a Conferência">
      {tone === 'ok' ? <ShieldCheck size={15} /> : <ShieldAlert size={15} />} {text}
    </button>
  );
};

export const Header: React.FC<{ onOpenProjects: () => void }> = ({ onOpenProjects }) => {
  const project = useProject();
  const { undo, redo, renameProject } = useHarnessStore.getState();
  const canUndo = useHarnessStore((s) => s.past.length > 0);
  const canRedo = useHarnessStore((s) => s.future.length > 0);
  const mode = useUiStore((s) => s.prefs.mode);
  const setMode = useUiStore((s) => s.setMode);

  return (
    <header className="app-header no-print">
      <div className="brand">
        <span className="brand-icon">
          <Zap size={17} />
        </span>
        <span className="brand-name">GaragemHarness</span>
      </div>

      <div className="project-box">
        <NameField
          key={project.id}
          className="project-name"
          aria-label="Nome do projeto"
          value={project.name}
          onChange={renameProject}
        />
        <button className="btn small" onClick={onOpenProjects}>
          <FolderOpen size={15} /> Projetos
        </button>
        <SaveStatus />
      </div>

      <div className="header-actions">
        <CheckPill />
        <div className="button-pair">
          <button className="btn icon" onClick={undo} disabled={!canUndo} title="Desfazer (Ctrl+Z)" aria-label="Desfazer">
            <Undo2 size={16} />
          </button>
          <button className="btn icon" onClick={redo} disabled={!canRedo} title="Refazer (Ctrl+Y)" aria-label="Refazer">
            <Redo2 size={16} />
          </button>
        </div>
        <button className="btn small" onClick={exportAllProjects} title="Baixar uma cópia de todos os projetos">
          <Download size={15} /> Backup
        </button>
        <div className="segmented" role="group" aria-label="Quantidade de telas">
          <button aria-pressed={mode === 'beginner'} onClick={() => setMode('beginner')} title="Só o essencial, em quatro etapas">
            Iniciante
          </button>
          <button aria-pressed={mode === 'full'} onClick={() => setMode('full')} title="Todas as telas">
            Completo
          </button>
        </div>
      </div>
    </header>
  );
};
