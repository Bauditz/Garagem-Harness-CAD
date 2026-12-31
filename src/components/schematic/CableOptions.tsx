import { X } from 'lucide-react';
import React from 'react';
import { AUTOMOTIVE_COLORS } from '../../catalog/colors';
import { patchCable, twistWith } from '../../engine/edit';
import { MAX_RINGS } from '../../engine/project';
import { getAnalysis, useProject } from '../../store/derived';
import { useHarnessStore } from '../../store/useHarnessStore';
import { ShieldGround, Wire } from '../../types/harness';
import { HelpTip } from '../ui/HelpTip';

/** Par trançado, malha e anéis coloridos de um fio. */
export const CableOptions: React.FC<{ wire: Wire }> = ({ wire }) => {
  const project = useProject();
  const { updateProject, updateWire } = useHarnessStore.getState();
  const row = getAnalysis(project).rows.find((r) => r.wire.id === wire.id);
  const partner = project.wires.find((w) => w.id !== wire.id && wire.twistedPairGroup && w.twistedPairGroup === wire.twistedPairGroup);
  const rings = wire.rings ?? [];
  const setRings = (next: typeof rings) => updateWire(wire.id, { rings: next.length ? next : undefined });
  const inUse = Boolean(partner || wire.shielded || rings.length);

  return (
    <details className="cable-options" open={inUse || undefined}>
      <summary>Par trançado, malha e anéis</summary>
      <label>
        <span>Trançar com <HelpTip term="pair" /></span>
        <select
          value={partner?.id ?? ''}
          onChange={(e) => {
            const other = e.target.value || null;
            updateProject((p) => twistWith(partner && other ? twistWith(p, wire.id, null) : p, wire.id, other));
          }}
        >
          <option value="">Nenhum fio</option>
          {project.wires.filter((w) => w.id !== wire.id).map((w) => (
            <option key={w.id} value={w.id}>
              {w.label}
            </option>
          ))}
        </select>
      </label>
      <label className="checkbox">
        <input
          type="checkbox"
          checked={Boolean(wire.shielded)}
          onChange={(e) =>
            updateProject((p) =>
              patchCable(p, wire.id, e.target.checked ? { shielded: true, shieldGround: 'from' } : { shielded: undefined, shieldGround: undefined })
            )
          }
        />
        Cabo blindado, com malha <HelpTip term="shield" />
      </label>
      {wire.shielded && (
        <label>
          Malha ligada ao terra em
          <select
            value={wire.shieldGround ?? 'none'}
            onChange={(e) => updateProject((p) => patchCable(p, wire.id, { shieldGround: e.target.value as ShieldGround }))}
          >
            <option value="from">{row?.from.node?.code}, só esta ponta</option>
            <option value="to">{row?.to.node?.code}, só esta ponta</option>
            <option value="both">Nas duas pontas</option>
            <option value="none">Nenhuma ponta</option>
          </select>
        </label>
      )}
      <div>
        <span className="field-title">Anéis coloridos <HelpTip term="rings" /></span>
        <div className="dots">
          {rings.map((r, i) => (
            <span key={i} className="color-pill">
              <i style={{ background: r.hex }} /> {r.name}
              <button aria-label={`Tirar o anel ${r.name}`} onClick={() => setRings(rings.filter((_, x) => x !== i))}>
                <X size={12} />
              </button>
            </span>
          ))}
          {rings.length < MAX_RINGS && (
            <select
              aria-label="Acrescentar anel"
              value=""
              onChange={(e) => {
                const color = AUTOMOTIVE_COLORS.find((c) => c.hex === e.target.value);
                if (color) setRings([...rings, color]);
              }}
            >
              <option value="">Acrescentar anel</option>
              {AUTOMOTIVE_COLORS.map((c) => (
                <option key={c.hex} value={c.hex}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>
    </details>
  );
};
