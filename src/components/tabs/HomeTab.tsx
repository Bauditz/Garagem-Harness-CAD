import { ArrowRight, Cpu, FolderOpen, GraduationCap, Plus } from 'lucide-react';
import React from 'react';
import { benchProgress } from '../../engine/progress';
import { findGuide, guideProgress } from '../../learn/guide';
import { getBom, getIssues, getTestPlan, useProject } from '../../store/derived';
import { useUiStore } from '../../store/useUiStore';
import { TabId } from '../../types/harness';
import { startProject } from '../actions';
import { money, plural } from '../../format';

interface Stage {
  tab: TabId;
  title: string;
  text: string;
  status: string;
  done: boolean;
}

export const HomeTab: React.FC = () => {
  const project = useProject();
  const setTab = useUiStore((s) => s.setTab);
  const visited = useUiStore((s) => s.visitedTabs);
  const errors = getIssues(project).filter((i) => i.severity === 'error').length;
  const bom = getBom(project);
  const plan = getTestPlan(project);
  const steps = [...plan.mustBeep, ...plan.mustNotBeep];
  const tested = steps.filter((s) => project.testChecks[s.key]).length;
  const bench = benchProgress(project);
  const hasWires = project.wires.length > 0;
  const guide = findGuide(project.guideId);
  const guideOpen = guide && guideProgress(guide, project, visited).current !== null;

  const stages: Stage[] = [
    {
      tab: 'schematic',
      title: 'Desenhar',
      text: 'Coloque as peças e ligue os pinos.',
      status: `${plural(project.nodes.length, 'peça', 'peças')}, ${plural(project.wires.length, 'fio', 'fios')}`,
      done: hasWires,
    },
    {
      tab: 'check',
      title: 'Conferir',
      text: 'O app procura erros e explica cada um.',
      status: !hasWires ? 'Desenhe primeiro' : errors ? plural(errors, 'erro para resolver', 'erros para resolver') : 'Nenhum erro',
      done: hasWires && errors === 0,
    },
    {
      tab: 'bom',
      title: 'Comprar',
      text: 'Fios, terminais e fusíveis já somados.',
      status: !hasWires ? 'Desenhe primeiro' : bom.missingPrices ? `Faltam ${plural(bom.missingPrices, 'preço', 'preços')}` : money(bom.total),
      done: hasWires && bom.missingPrices === 0,
    },
    {
      tab: 'bench',
      title: 'Montar',
      text: 'Corte, crimpe e teste fio por fio.',
      status: hasWires ? `${bench}% montado, ${tested} de ${steps.length} medições` : 'Desenhe primeiro',
      done: hasWires && bench === 100 && tested === steps.length,
    },
  ];
  const next = stages.findIndex((s) => !s.done);

  return (
    <div className="page home">
      <header className="home-hero">
        <p className="muted">Projeto aberto</p>
        <h1>{project.name}</h1>
        {guideOpen && (
          <button className="btn primary" onClick={() => setTab('schematic')}>
            Continuar a aula guiada <ArrowRight size={16} />
          </button>
        )}
      </header>

      <ol className="stages">
        {stages.map((stage, i) => (
          <li key={stage.title}>
            <button className={`stage ${i === next ? 'next' : ''} ${stage.done ? 'done' : ''}`} onClick={() => setTab(stage.tab)}>
              <span className="stage-number">{i + 1}</span>
              <strong>{stage.title}</strong>
              <span>{stage.text}</span>
              <small>{stage.status}</small>
            </button>
          </li>
        ))}
      </ol>

      <section className="start-row">
        <div>
          <h2>Primeira vez fazendo um chicote?</h2>
          <p>
            Monte um farol auxiliar com relé, passo a passo. O app aponta onde clicar e explica o motivo de cada ligação.
          </p>
        </div>
        <button className="btn primary" onClick={() => startProject('guide')}>
          <GraduationCap size={17} /> Fazer a aula guiada
        </button>
      </section>
      <section className="start-row plain">
        <div>
          <h2>Já sabe o que quer montar?</h2>
          <p>Comece do zero ou abra um exemplo e adapte.</p>
        </div>
        <div className="button-row">
          <button className="btn" onClick={() => startProject('empty', '', project.vehicleType)}>
            <Plus size={16} /> Projeto vazio
          </button>
          <button className="btn" onClick={() => startProject('sample', '', project.vehicleType)}>
            <FolderOpen size={16} /> Abrir exemplo
          </button>
          <button className="btn" onClick={() => startProject('speeduino')}>
            <Cpu size={16} /> Exemplo com Speeduino
          </button>
        </div>
      </section>
    </div>
  );
};
