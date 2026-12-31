import { Plus, Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import { BranchPhysicalAnalysis } from '../../engine/concentric';
import { getAnalysis, useProject } from '../../store/derived';
import { useHarnessStore } from '../../store/useHarnessStore';
import { HarnessBranch, SleevingType } from '../../types/harness';
import { deleteBranchWithUndo } from '../actions';
import { decimal, plural } from '../../format';
import { NameField, NumberField } from '../ui/Fields';
import { HelpTip } from '../ui/HelpTip';
import { EmptyState, Page } from '../ui/Page';

const SLEEVINGS: Record<SleevingType, string> = {
  dr25: 'Termo-retrátil DR-25',
  braided: 'Malha expansível',
  loom: 'Conduíte corrugado',
  cloth_tape: 'Fita de tecido',
};

const CrossSection: React.FC<{ analysis: BranchPhysicalAnalysis; name: string }> = ({ analysis, name }) => {
  const radius = analysis.bundleOdMm / 2;
  const size = radius * 1.25;
  return (
    <svg className="cross-section" viewBox={`${-size} ${-size} ${size * 2} ${size * 2}`} role="img" aria-label={`Corte do ramo ${name}`}>
      <circle r={radius * 1.1} fill="#0b1220" stroke="#64748b" strokeWidth={radius * 0.05} />
      {analysis.placedWires.map((w, i) => {
        const r = w.odMm / 2;
        return (
          <g key={i} transform={`translate(${w.x}, ${w.y})`}>
            <title>{w.label}</title>
            <circle r={r * 0.97} fill={w.isFiller ? 'none' : w.baseColor} stroke={w.isFiller ? '#64748b' : '#cbd5e1'} strokeWidth={r * 0.07} strokeDasharray={w.isFiller ? `${r * 0.35} ${r * 0.25}` : undefined} />
            {w.stripeColor && <line x1={-r * 0.75} y1={-r * 0.35} x2={r * 0.75} y2={r * 0.35} stroke={w.stripeColor} strokeWidth={r * 0.4} />}
          </g>
        );
      })}
    </svg>
  );
};

const FIT_TEXT: Record<BranchPhysicalAnalysis['dr25FitStatus'], string> = {
  ideal: 'Serve bem: encolhe firme, sem esticar demais.',
  loose: 'Pode ficar folgado. Engrosse o feixe com fita antes de encolher.',
  tight: 'Entra justo. Passe a capa antes de colocar o segundo conector.',
  none: 'O feixe é grosso demais para o DR-25. Divida em dois ramos ou use malha.',
};

const BranchDetails: React.FC<{ branch: HarnessBranch; analysis: BranchPhysicalAnalysis }> = ({ branch, analysis }) => {
  const project = useProject();
  const updateBranch = useHarnessStore((s) => s.updateBranch);
  return (
    <div className="two-columns">
      <section className="card">
        <div className="form-grid">
          <label>
            Nome do ramo
            <NameField value={branch.name} onChange={(name) => updateBranch(branch.id, { name })} />
          </label>
          <label>
            Comprimento (mm)
            <NumberField value={branch.lengthMm} min={10} onChange={(lengthMm) => updateBranch(branch.id, { lengthMm })} />
          </label>
          <label>
            Revestimento
            <select value={branch.sleeving} onChange={(e) => updateBranch(branch.id, { sleeving: e.target.value as SleevingType })}>
              {Object.entries(SLEEVINGS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </label>
        </div>
        {analysis.wireCount > 0 && (
          <>
            <div className="stats">
              <div className="stat main">
                <span>Diâmetro do feixe <HelpTip term="od" /></span>
                <strong>{decimal(analysis.bundleOdMm)} mm</strong>
              </div>
              <div className="stat">
                <span>Curva mínima <HelpTip term="bend" /></span>
                <strong>{analysis.minBendRadiusMm} mm</strong>
              </div>
              <div className="stat">
                <span>Peso</span>
                <strong>{analysis.estimatedWeightG} g</strong>
              </div>
            </div>
            <p className={`note ${branch.sleeving === 'dr25' && analysis.dr25FitStatus !== 'ideal' ? 'warning' : ''}`}>
              <span>
                <strong>Compre: {analysis.sleevingLabel}</strong> {branch.sleeving === 'dr25' && <HelpTip term="dr25" />}
                <br />
                {branch.sleeving === 'dr25' && FIT_TEXT[analysis.dr25FitStatus]}
              </span>
            </p>
          </>
        )}
        {project.branches.length > 1 && (
          <button className="btn danger small" onClick={() => deleteBranchWithUndo(branch.id)}>
            <Trash2 size={14} /> Apagar ramo
          </button>
        )}
      </section>

      <section className="card">
        <h2>
          Trança concêntrica <HelpTip term="concentric" />
        </h2>
        {analysis.wireCount === 0 ? (
          <EmptyState title="Nenhum fio neste ramo" text="Escolha este ramo no painel de um fio, no esquemático." />
        ) : (
          <>
            <CrossSection analysis={analysis} name={branch.name} />
            <p className="face-caption">
              {plural(analysis.wireCount, 'fio', 'fios')}
              {analysis.fillerCount > 0 && ` e ${analysis.fillerCount} de preenchimento (tracejados)`}{' '}
              {analysis.fillerCount > 0 && <HelpTip term="filler" />}
            </p>
            <table>
              <thead>
                <tr>
                  <th>Camada</th>
                  <th>Fios</th>
                  <th>Torcer para</th>
                  <th>Fator <HelpTip term="twist" /></th>
                </tr>
              </thead>
              <tbody>
                {analysis.layers.map((l) => (
                  <tr key={l.layerIndex}>
                    <td>{l.layerIndex === 0 ? 'Núcleo' : `${l.layerIndex}ª`}</td>
                    <td>
                      {l.wireCount}
                      {l.fillerCount > 0 && ` + ${l.fillerCount}`}
                    </td>
                    <td>{{ CORE: 'Sem torção', CW: 'Direita ↻', CCW: 'Esquerda ↺' }[l.direction]}</td>
                    <td>
                      <NumberField
                        aria-label={`Fator da camada ${l.layerIndex}`}
                        value={l.twistFactor}
                        min={1}
                        max={1.5}
                        onChange={(factor) => {
                          const next = analysis.layers.map((x) => x.twistFactor);
                          next[l.layerIndex] = factor;
                          updateBranch(branch.id, {
                            twistFactorByLayer: [...next, ...branch.twistFactorByLayer.slice(next.length)],
                          });
                        }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </section>
    </div>
  );
};

export const ConcentricTab: React.FC = () => {
  const project = useProject();
  const addBranch = useHarnessStore((s) => s.addBranch);
  const { branches } = getAnalysis(project);
  const [selected, setSelected] = useState('');
  const [newName, setNewName] = useState('');
  const active = branches.find((b) => b.branch.id === selected) ?? branches[0];

  return (
    <Page
      title="Trança e revestimento"
      intro="Divida o chicote em ramos e escolha a capa de cada um. A trança concêntrica é opcional: um feixe reto com malha também funciona."
      actions={
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            setSelected(addBranch(newName.trim() || `Ramo ${branches.length + 1}`));
            setNewName('');
          }}
        >
          <input type="text" value={newName} placeholder="Ex.: Ramo do guidão" aria-label="Nome do novo ramo" onChange={(e) => setNewName(e.target.value)} />
          <button className="btn">
            <Plus size={16} /> Novo ramo
          </button>
        </form>
      }
    >
      <div className="chips">
        {branches.map(({ branch, analysis }) => (
          <button key={branch.id} className="chip" aria-pressed={branch.id === active?.branch.id} onClick={() => setSelected(branch.id)}>
            {branch.name} ({analysis.wireCount})
          </button>
        ))}
      </div>
      {active ? (
        <BranchDetails key={active.branch.id} {...active} />
      ) : (
        <EmptyState title="Nenhum ramo" text="Crie o primeiro ramo acima." />
      )}
    </Page>
  );
};
