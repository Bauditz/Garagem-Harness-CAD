import { Trash2, X } from 'lucide-react';
import React, { useMemo } from 'react';
import { CIRCUIT_TYPE_LABELS } from '../../catalog/colors';
import { mapProtectingFuses, suggestGaugeMm2, wireAmpacityA } from '../../engine/circuits';
import { WIRE_GAUGES, calculateVoltageDropV } from '../../engine/electrical';
import { getAnalysis, getIssues, useProject } from '../../store/derived';
import { useHarnessStore } from '../../store/useHarnessStore';
import { useUiStore } from '../../store/useUiStore';
import { CircuitType, InsulationType, Wire } from '../../types/harness';
import { deleteWireWithUndo } from '../actions';
import { decimal } from '../../format';
import { IssueCard } from '../IssueCard';
import { NameField, NumberField } from '../ui/Fields';
import { HelpTip } from '../ui/HelpTip';
import { WireColorEditor, WireSwatch } from '../ui/WireColor';
import { CableOptions } from './CableOptions';

export const INSULATION_LABELS: Record<InsulationType, string> = {
  tefzel: 'Tefzel (competição)',
  txl: 'TXL / GXL (automotivo)',
  pvc: 'PVC comum',
};

export const WireInspector: React.FC<{ wire: Wire }> = ({ wire }) => {
  const project = useProject();
  const updateWire = useHarnessStore((s) => s.updateWire);
  const select = useUiStore((s) => s.select);
  const row = getAnalysis(project).rows.find((r) => r.wire.id === wire.id);
  const issues = getIssues(project).filter((i) => i.wireId === wire.id);
  const fuse = useMemo(
    () => mapProtectingFuses(project, new Map(project.nodes.map((n) => [n.id, n]))).get(wire.id),
    [project, wire.id]
  );
  const patch = (change: Partial<Wire>) => updateWire(wire.id, change);

  const limit = wireAmpacityA(wire);
  const usage = Math.round((wire.expectedCurrentA / limit) * 100);
  const dropPct =
    (calculateVoltageDropV(wire.gaugeMm2, wire.insulation, wire.expectedCurrentA, wire.lengthMm / 1000) / project.systemVoltage) * 100;
  const suggested = suggestGaugeMm2(wire, project.systemVoltage, fuse?.fuseA);

  return (
    <aside className="inspector" aria-label="Detalhes do fio">
      <header>
        <WireSwatch wire={wire} large />
        <h2>
          {row?.from.ref} → {row?.to.ref}
        </h2>
        <button className="btn icon" onClick={() => select(null)} aria-label="Fechar detalhes">
          <X size={16} />
        </button>
      </header>

      {issues.map((i) => (
        <IssueCard key={i.id} issue={i} compact />
      ))}

      <label>
        Etiqueta
        <NameField value={wire.label} onChange={(label) => patch({ label })} />
      </label>
      <div className="form-grid">
        <label>
          <span>Corrente (A) <HelpTip term="ampacity" /></span>
          <NumberField value={wire.expectedCurrentA} onChange={(v) => patch({ expectedCurrentA: v })} />
        </label>
        <label>
          Comprimento (mm)
          <NumberField value={wire.lengthMm} min={1} onChange={(v) => patch({ lengthMm: v })} />
        </label>
      </div>
      <label>
        <span>Bitola <HelpTip term="gauge" /></span>
        <select value={wire.gaugeMm2} onChange={(e) => patch({ gaugeMm2: Number(e.target.value) })}>
          {WIRE_GAUGES.map((g) => (
            <option key={g.mm2} value={g.mm2}>
              {decimal(g.mm2, 2)} mm² (≈ {g.awg}), até {decimal(g.maxCurrentA[wire.insulation])} A
            </option>
          ))}
        </select>
      </label>

      <div className="wire-health">
        <div className="meter">
          <span>
            Uso do fio: {decimal(wire.expectedCurrentA)} de {decimal(limit)} A
          </span>
          <meter min={0} max={100} low={80.1} high={100} optimum={0} value={Math.min(usage, 100)} />
        </div>
        <span>
          Queda de tensão: {decimal(dropPct, 2)}% <HelpTip term="drop" />
        </span>
        <span>
          {fuse ? `Fusível: ${decimal(fuse.fuseA)} A em ${fuse.label}` : 'Nenhum fusível neste caminho'}{' '}
          <HelpTip term="fuse" />
        </span>
        {suggested !== null && suggested !== wire.gaugeMm2 && (
          <button className="btn small" onClick={() => patch({ gaugeMm2: suggested })}>
            Usar {decimal(suggested, 2)} mm², a menor bitola que atende
          </button>
        )}
      </div>

      <WireColorEditor wire={wire} />
      <CableOptions wire={wire} />

      <label>
        Função
        <select value={wire.circuitType} onChange={(e) => patch({ circuitType: e.target.value as CircuitType })}>
          {Object.entries(CIRCUIT_TYPE_LABELS).map(([key, meta]) => (
            <option key={key} value={key}>
              {meta.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Capa do fio
        <select value={wire.insulation} onChange={(e) => patch({ insulation: e.target.value as InsulationType })}>
          {Object.entries(INSULATION_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>Ramo <HelpTip term="branch" /></span>
        <select value={wire.branchId} onChange={(e) => patch({ branchId: e.target.value })}>
          {!row?.branch && <option value={wire.branchId}>Escolha um ramo</option>}
          {project.branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </label>
      <button className="btn danger" onClick={() => deleteWireWithUndo(wire.id)}>
        <Trash2 size={15} /> Apagar fio
      </button>
    </aside>
  );
};
