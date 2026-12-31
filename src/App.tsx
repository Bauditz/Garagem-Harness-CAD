import React, { useEffect, useState } from 'react';
import { Banners } from './components/Banners';
import { Header } from './components/Header';
import { visibleNavigation } from './components/navigation';
import { ProjectsModal } from './components/modals/ProjectsModal';
import { SchematicTab } from './components/schematic/SchematicTab';
import { BenchTab } from './components/tabs/BenchTab';
import { BomTab } from './components/tabs/BomTab';
import { CalculatorTab } from './components/tabs/CalculatorTab';
import { CheckTab } from './components/tabs/CheckTab';
import { ConcentricTab } from './components/tabs/ConcentricTab';
import { ConnectionsTab } from './components/tabs/ConnectionsTab';
import { ConnectorsTab } from './components/tabs/ConnectorsTab';
import { CutListTab } from './components/tabs/CutListTab';
import { FormboardTab } from './components/tabs/FormboardTab';
import { HomeTab } from './components/tabs/HomeTab';
import { LearnTab } from './components/tabs/LearnTab';
import { PackageTab } from './components/tabs/PackageTab';
import { SimulateTab } from './components/tabs/SimulateTab';
import { TestTab } from './components/tabs/TestTab';
import { VersionsTab } from './components/tabs/VersionsTab';
import { Toasts } from './components/ui/Toasts';
import { useProject } from './store/derived';
import { useHarnessStore } from './store/useHarnessStore';
import { useUiStore } from './store/useUiStore';
import { TabId } from './types/harness';

const SCREENS: Record<TabId, React.FC> = {
  home: HomeTab,
  learn: LearnTab,
  schematic: SchematicTab,
  connections: ConnectionsTab,
  connectors: ConnectorsTab,
  check: CheckTab,
  calculator: CalculatorTab,
  bom: BomTab,
  cutlist: CutListTab,
  concentric: ConcentricTab,
  formboard: FormboardTab,
  bench: BenchTab,
  test: TestTab,
  simulate: SimulateTab,
  package: PackageTab,
  versions: VersionsTab,
};

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && target.matches('input:not([type=checkbox]), textarea, select');

function useUndoShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Dentro de um campo vale o desfazer do próprio navegador.
      if (!(e.ctrlKey || e.metaKey) || isTyping(e.target)) return;
      const key = e.key.toLowerCase();
      const { undo, redo } = useHarnessStore.getState();
      if (key === 'z' && !e.shiftKey) undo();
      else if (key === 'y' || key === 'z') redo();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

export const App: React.FC = () => {
  const tab = useUiStore((s) => s.tab);
  const mode = useUiStore((s) => s.prefs.mode);
  const setTab = useUiStore((s) => s.setTab);
  const projectId = useProject().id;
  const [showProjects, setShowProjects] = useState(false);
  const Screen = SCREENS[tab];

  useUndoShortcuts();
  useEffect(() => {
    // Pede ao navegador para não apagar os projetos quando faltar espaço no disco.
    navigator.storage?.persist?.().catch(() => undefined);
  }, []);

  return (
    <div className="app">
      <Header onOpenProjects={() => setShowProjects(true)} />
      <Banners />
      <div className="app-body">
        <nav className="side-nav no-print" aria-label="Telas">
          {visibleNavigation(mode, tab).map((group) => (
            <div key={group.title} className="nav-group">
              {group.title && <span className="nav-title">{group.title}</span>}
              {group.items.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  className="nav-item"
                  aria-current={tab === id ? 'page' : undefined}
                  onClick={() => setTab(id)}
                >
                  <Icon size={17} /> <span>{label}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>
        <main className="app-main">
          {/* Trocar de projeto recomeça a tela, sem restos do projeto anterior. */}
          <Screen key={projectId} />
        </main>
      </div>
      {showProjects && <ProjectsModal onClose={() => setShowProjects(false)} />}
      <Toasts />
    </div>
  );
};

export default App;
