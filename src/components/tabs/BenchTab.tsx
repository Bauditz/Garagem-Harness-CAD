import { Check, Search } from 'lucide-react';
import React, { useState } from 'react';
import { benchProgress } from '../../engine/progress';
import { getAnalysis, useProject } from '../../store/derived';
import { useHarnessStore } from '../../store/useHarnessStore';
import { useUiStore } from '../../store/useUiStore';
import { BranchBenchStatus, WireBenchStatus } from '../../types/harness';
import { decimal } from '../../format';
import { HelpTip } from '../ui/HelpTip';
import { EmptyState, Page } from '../ui/Page';
import { WireRings, WireSwatch, cableText, wireColorText } from '../ui/WireColor';

const WIRE_STEPS: Array<[keyof WireBenchStatus, string]> = [
  ['cut', 'Cortado'],
  ['crimped', 'Crimpado'],
  ['continuity', 'Fio testado'],
];
const BRANCH_STEPS: Array<[keyof BranchBenchStatus, string]> = [
  ['twisted', 'Feixe pronto'],
  ['sleeved', 'Revestido'],
  ['labeled', 'Etiquetado'],
];

const StepButton: React.FC<{ on: boolean; label: string; onClick: () => void }> = ({ on, label, onClick }) => (
  <button className="step-button" aria-pressed={on} onClick={onClick}>
    <span className="step-box">{on && <Check size={16} />}</span> {label}
  </button>
);

export const BenchTab: React.FC = () => {
  const project = useProject();
  const { toggleWireBench, toggleBranchBench } = useHarnessStore.getState();
  const setTab = useUiStore((s) => s.setTab);
  const { rows, branches } = getAnalysis(project);
  const [query, setQuery] = useState('');
  const [hideDone, setHideDone] = useState(false);
  const percent = benchProgress(project);
  const text = query.trim().toLowerCase();
  const isDone = (bench: WireBenchStatus) => WIRE_STEPS.every(([key]) => bench[key]);
  const visible = rows.filter(
    (r) =>
      (!hideDone || !isDone(r.wire.bench)) &&
      `${r.wire.label} ${r.from.ref} ${r.to.ref} ${wireColorText(r.wire)}`.toLowerCase().includes(text)
  );

  return (
    <Page
      title="Bancada"
      intro={<>Marque cada etapa conforme monta. Crimpe <HelpTip term="crimp" />, puxe para testar e só então siga.</>}
      actions={
        <div className="bench-progress">
          <span>{percent}% montado</span>
          <progress max={100} value={percent} />
        </div>
      }
    >
      {rows.length === 0 ? (
        <EmptyState title="Nada para montar ainda" text="Desenhe os fios primeiro. Cada um vira uma linha aqui." />
      ) : (
        <>
          <div className="filter-row">
            <label className="search">
              <Search size={15} />
              <input type="search" value={query} placeholder="Etiqueta, pino ou cor" aria-label="Procurar fio" onChange={(e) => setQuery(e.target.value)} />
            </label>
            <label className="checkbox">
              <input type="checkbox" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} /> Esconder os prontos
            </label>
          </div>
          <ul className="bench-list">
            {visible.map(({ wire, from, to, cutMm }) => (
              <li key={wire.id} className={isDone(wire.bench) ? 'done' : ''}>
                <WireSwatch wire={wire} large />
                <div className="bench-info">
                  <strong>{wire.label} <WireRings wire={wire} /></strong>
                  <span>
                    {from.ref} → {to.ref}, {decimal(wire.gaugeMm2, 2)} mm², cortar com {cutMm} mm
                    {cableText(wire) && `, ${cableText(wire)}`}
                  </span>
                </div>
                <div className="bench-steps">
                  {WIRE_STEPS.map(([key, label]) => (
                    <StepButton key={key} on={wire.bench[key]} label={label} onClick={() => toggleWireBench(wire.id, key)} />
                  ))}
                </div>
              </li>
            ))}
            {visible.length === 0 && <li className="muted">Nenhum fio nessa busca.</li>}
          </ul>

          <h2>Acabamento dos ramos</h2>
          <ul className="bench-list">
            {branches.filter((b) => b.analysis.wireCount > 0).map(({ branch, analysis }) => (
              <li key={branch.id}>
                <div className="bench-info">
                  <strong>{branch.name}</strong>
                  <span>
                    {branch.lengthMm} mm, {analysis.sleevingLabel}
                  </span>
                </div>
                <div className="bench-steps">
                  {BRANCH_STEPS.map(([key, label]) => (
                    <StepButton key={key} on={branch.bench[key]} label={label} onClick={() => toggleBranchBench(branch.id, key)} />
                  ))}
                </div>
              </li>
            ))}
          </ul>
          <button className="btn primary" onClick={() => setTab('test')}>
            Montou tudo? Faça o teste com multímetro
          </button>
        </>
      )}
    </Page>
  );
};
