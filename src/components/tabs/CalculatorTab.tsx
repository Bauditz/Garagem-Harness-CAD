import { AlertTriangle, Check, Zap } from 'lucide-react';
import React, { useState } from 'react';
import { CircuitCalcResult, MOTO_STATOR_PRESETS, calculateCircuitSizing, calculateMotoCharging } from '../../engine/electrical';
import { useProject } from '../../store/derived';
import { useHarnessStore } from '../../store/useHarnessStore';
import { useUiStore } from '../../store/useUiStore';
import { InsulationType } from '../../types/harness';
import { decimal } from '../../format';
import { INSULATION_LABELS } from '../schematic/WireInspector';
import { NumberField } from '../ui/Fields';
import { HelpTip } from '../ui/HelpTip';
import { Page } from '../ui/Page';

const VOLTAGES = [
  { value: 12, label: '12,0 V, bateria parada' },
  { value: 13.8, label: '13,8 V, moto ligada' },
  { value: 14.2, label: '14,2 V, carro ligado' },
  { value: 24, label: '24,0 V, caminhão' },
];

const Stat: React.FC<{ label: React.ReactNode; value: string; note?: string; main?: boolean }> = ({ label, value, note, main }) => (
  <div className={`stat ${main ? 'main' : ''}`}>
    <span>{label}</span>
    <strong>{value}</strong>
    {note && <small>{note}</small>}
  </div>
);

const gaugeText = (r: CircuitCalcResult) =>
  r.ok ? `${decimal(r.recommendedGauge.mm2, 2)} mm²` : 'Sem solução';

const NoSolution: React.FC<{ message: string }> = ({ message }) => (
  <p className="note error" role="alert">
    <AlertTriangle size={17} /> <span>{message}</span>
  </p>
);

const WireCalculator: React.FC = () => {
  const project = useProject();
  const [voltageV, setVoltage] = useState(project.systemVoltage);
  const [unit, setUnit] = useState<'A' | 'W'>('A');
  const [load, setLoad] = useState(10);
  const [lengthM, setLength] = useState(2);
  const [roundTrip, setRoundTrip] = useState(true);
  const [maxDropPct, setMaxDrop] = useState(3);
  const [insulation, setInsulation] = useState<InsulationType>('txl');
  const currentA = unit === 'A' ? load : load / voltageV;
  const result = calculateCircuitSizing({ voltageV, currentA, lengthM, roundTrip, maxDropPct, insulation });
  const voltages = VOLTAGES.some((v) => v.value === voltageV)
    ? VOLTAGES
    : [...VOLTAGES, { value: voltageV, label: `${decimal(voltageV)} V, deste projeto` }];

  return (
    <section className="card">
      <h2>Que fio e que fusível usar?</h2>
      <div className="form-grid">
        <label>
          Carga
          <span className="with-unit">
            <NumberField value={load} min={0.01} onChange={setLoad} aria-label="Carga" />
            <select value={unit} aria-label="Unidade da carga" onChange={(e) => setUnit(e.target.value as 'A' | 'W')}>
              <option value="A">ampères</option>
              <option value="W">watts</option>
            </select>
          </span>
        </label>
        <label>
          Distância até a carga (m)
          <NumberField value={lengthM} min={0.05} onChange={setLength} />
        </label>
        <label>
          Tensão
          <select value={voltageV} onChange={(e) => setVoltage(Number(e.target.value))}>
            {voltages.map((v) => (
              <option key={v.value} value={v.value}>{v.label}</option>
            ))}
          </select>
        </label>
        <label>
          <span>Queda aceitável <HelpTip term="drop" /></span>
          <select value={maxDropPct} onChange={(e) => setMaxDrop(Number(e.target.value))}>
            <option value={2}>2%: bomba, bobina, ECU</option>
            <option value={3}>3%: uso comum</option>
            <option value={5}>5%: acessórios</option>
          </select>
        </label>
        <label>
          Capa do fio
          <select value={insulation} onChange={(e) => setInsulation(e.target.value as InsulationType)}>
            {Object.entries(INSULATION_LABELS).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
        </label>
        <label className="checkbox">
          <input type="checkbox" checked={roundTrip} onChange={(e) => setRoundTrip(e.target.checked)} />
          Contar também o fio de terra
        </label>
      </div>
      {result.ok ? (
        <>
          <div className="stats">
            <Stat main label={<>Fio <HelpTip term="gauge" /></>} value={gaugeText(result)} note={`≈ ${result.recommendedGauge.awg}, aguenta ${decimal(result.maxSafeFuseForWireA)} A no chicote`} />
            <Stat main label={<>Fusível <HelpTip term="fuse" /></>} value={`${decimal(result.recommendedFuseA)} A`} note={result.fuseType} />
            <Stat label="Queda de tensão" value={`${decimal(result.voltageDropPct)}%`} note={`${decimal(result.voltageDropV, 2)} V a menos na carga`} />
          </div>
          <p className="note">
            <Check size={17} />
            <span>
              A carga puxa {decimal(currentA)} A. Com 25% de folga, o fusível é de {decimal(result.recommendedFuseA)} A, abaixo dos {decimal(result.maxSafeFuseForWireA)} A do fio.{' '}
              {result.limitedBy === 'voltage_drop' && 'A bitola subiu por causa da distância. '}
              {result.needsRelay ? 'Acima de 8 A, comande por relé, não direto no botão.' : 'Um botão comum costuma aguentar; confira o limite dele.'}
            </span>
          </p>
        </>
      ) : (
        <NoSolution message={result.message} />
      )}
    </section>
  );
};

const ChargingCalculator: React.FC = () => {
  const project = useProject();
  const insertKit = useHarnessStore((s) => s.insertChargingKit);
  const { setTab, toast } = useUiStore.getState();
  const [statorW, setStator] = useState(320);
  const [phases, setPhases] = useState<1 | 3>(3);
  const [loadW, setLoad] = useState(185);
  const [cableM, setCable] = useState(0.8);
  const r = calculateMotoCharging(statorW, phases, project.systemVoltage, loadW, cableM);
  const { phase, dc } = r;

  return (
    <section className="card">
      <h2>
        Sistema de carga da moto <HelpTip term="stator" />
      </h2>
      <div className="chips">
        {MOTO_STATOR_PRESETS.map((p) => (
          <button
            key={p.id}
            className="chip"
            aria-pressed={p.statorWatts === statorW && p.phases === phases && p.baseLoadsW === loadW}
            onClick={() => {
              setStator(p.statorWatts);
              setPhases(p.phases);
              setLoad(p.baseLoadsW);
            }}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="form-grid">
        <label>
          Potência do estator (W)
          <NumberField value={statorW} min={20} onChange={setStator} />
        </label>
        <label>
          Tipo de estator
          <select value={phases} onChange={(e) => setPhases(Number(e.target.value) as 1 | 3)}>
            <option value={3}>Trifásico, 3 fios iguais</option>
            <option value={1}>Monofásico, 2 fios</option>
          </select>
        </label>
        <label>
          Tudo que fica ligado (W)
          <NumberField value={loadW} onChange={setLoad} />
        </label>
        <label>
          Comprimento do ramo (m)
          <NumberField value={cableM} min={0.1} onChange={setCable} />
        </label>
      </div>
      <div className="stats">
        <Stat label={`Fios do estator (${phases === 3 ? 3 : 2})`} value={gaugeText(phase)} note={`${decimal(r.phaseCurrentA)} A em cada um`} />
        <Stat label="Saída para a bateria" value={gaugeText(dc)} note={dc.ok ? `${decimal(r.maxDcCurrentA)} A, fusível de ${decimal(dc.recommendedFuseA)} A` : `${decimal(r.maxDcCurrentA)} A`} />
        <Stat
          label="Sobra de energia"
          value={`${decimal(r.balanceW, 0)} W`}
          note={{ ok: 'Dá para carregar a bateria', tight: 'No limite: troque lâmpadas por LED', overload: 'Falta energia: a bateria vai descarregar' }[r.status]}
        />
      </div>
      {!phase.ok && <NoSolution message={phase.message} />}
      {phase.ok && !dc.ok && <NoSolution message={dc.message} />}
      <button
        className="btn primary"
        disabled={!phase.ok || !dc.ok}
        onClick={() => {
          if (!phase.ok || !dc.ok) return;
          insertKit({
            phases,
            phaseMm2: phase.recommendedGauge.mm2,
            phaseCurrentA: r.phaseCurrentA,
            dcMm2: dc.recommendedGauge.mm2,
            dcCurrentA: r.maxDcCurrentA,
            mainFuseA: dc.recommendedFuseA,
            cableLengthMm: Math.round(cableM * 1000),
          });
          setTab('schematic');
          toast('Sistema de carga colocado no desenho, já com o fusível principal.');
        }}
      >
        <Zap size={16} /> Colocar no esquemático
      </button>
    </section>
  );
};

export const CalculatorTab: React.FC = () => (
  <Page title="Calculadora" intro="Informe a carga e a distância. O app escolhe o fio e o fusível, ou avisa quando não há solução segura.">
    <div className="two-columns">
      <WireCalculator />
      <ChargingCalculator />
    </div>
    <p className="footnote">
      Limites para fio dentro de um chicote, em área quente. Para TXL e PVC, as fontes públicas são normas náuticas e catálogos de fusível; nas bitolas de 0,35 e 0,5 mm² o valor é provisório e conservador.
    </p>
  </Page>
);
