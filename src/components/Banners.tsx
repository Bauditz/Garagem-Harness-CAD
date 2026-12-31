import React, { useEffect, useState } from 'react';
import { STORAGE_KEY } from '../store/persistence';
import { useHarnessStore } from '../store/useHarnessStore';
import { useUiStore } from '../store/useUiStore';
import { exportAllProjects } from './files';

const DAY_MS = 86_400_000;
const BACKUP_EVERY_DAYS = 7;

function backupIsDue(prefs: { lastBackupAt: string | null; firstUseAt: string }, updatedAt: string[]): boolean {
  const since = prefs.lastBackupAt ?? prefs.firstUseAt;
  const changed = updatedAt.some((date) => date > since);
  return changed && Date.now() - Date.parse(since) > BACKUP_EVERY_DAYS * DAY_MS;
}

/** Avisos que protegem os projetos. Só um aparece por vez, do mais grave ao mais leve. */
export const Banners: React.FC = () => {
  const saveStatus = useHarnessStore((s) => s.saveStatus);
  const notice = useHarnessStore((s) => s.loadNotice);
  const projects = useHarnessStore((s) => s.projects);
  const prefs = useUiStore((s) => s.prefs);
  const [otherTab, setOtherTab] = useState(false);
  const [snoozed, setSnoozed] = useState(false);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => e.key === STORAGE_KEY && setOtherTab(true);
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  if (saveStatus === 'error') {
    return (
      <div className="banner error no-print" role="alert">
        <span>
          O navegador não conseguiu salvar, provavelmente por falta de espaço. Baixe um backup agora para não perder nada.
        </span>
        <button className="btn small" onClick={exportAllProjects}>
          Baixar backup
        </button>
      </div>
    );
  }
  if (otherTab) {
    return (
      <div className="banner warning no-print" role="alert">
        <span>O app está aberto em outra aba e salvou alterações lá. Continuar aqui apaga o que foi feito na outra.</span>
        <button className="btn small" onClick={() => location.reload()}>
          Carregar a versão da outra aba
        </button>
      </div>
    );
  }
  if (notice) {
    return (
      <div className="banner warning no-print" role="alert">
        <span>{notice}</span>
        <button className="btn small" onClick={() => useHarnessStore.setState({ loadNotice: null })}>
          Entendi
        </button>
      </div>
    );
  }
  if (!snoozed && backupIsDue(prefs, projects.map((p) => p.updatedAt))) {
    return (
      <div className="banner no-print">
        <span>Seus projetos ficam só neste navegador. Limpar os dados dele apaga tudo. Que tal guardar um backup?</span>
        <button className="btn small primary" onClick={exportAllProjects}>
          Baixar backup
        </button>
        <button className="btn small" onClick={() => setSnoozed(true)}>
          Agora não
        </button>
      </div>
    );
  }
  return null;
};
