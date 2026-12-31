import { Download } from 'lucide-react';
import React from 'react';
import { cutListCsv, downloadTextFile, safeFileName } from '../../engine/exporters';
import { getAnalysis, useProject } from '../../store/derived';
import { useHarnessStore } from '../../store/useHarnessStore';
import { decimal, plural } from '../../format';
import { NumberField } from '../ui/Fields';
import { HelpTip } from '../ui/HelpTip';
import { EmptyState, Page } from '../ui/Page';
import { WireRings, WireSwatch, cableText, wireColorText } from '../ui/WireColor';

export const CutListTab: React.FC = () => {
  const project = useProject();
  const { setCutAllowance, toggleWireBench } = useHarnessStore.getState();
  const analysis = getAnalysis(project);
  const { rows } = analysis;
  const meters = rows.reduce((sum, r) => sum + r.cutMm, 0) / 1000;

  return (
    <Page
      title="Lista de corte"
      intro={`Corte cada fio com a medida da direita e marque. São ${plural(rows.length, 'fio', 'fios')}, ${decimal(meters)} m no total.`}
      actions={
        <>
          <label className="inline">
            <span>Sobra por ponta (mm) <HelpTip term="allowance" /></span>
            <NumberField value={project.cutAllowanceMm} max={500} onChange={setCutAllowance} />
          </label>
          <button
            className="btn"
            disabled={rows.length === 0}
            onClick={() => downloadTextFile(`corte-${safeFileName(project.name)}.csv`, cutListCsv(analysis), 'text/csv;charset=utf-8')}
          >
            <Download size={16} /> Planilha
          </button>
        </>
      }
    >
      {rows.length === 0 ? (
        <EmptyState title="Nenhum fio para cortar" text="Ligue os pinos no esquemático e a lista aparece aqui." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Cortado</th>
                <th>Etiqueta</th>
                <th>Cor</th>
                <th>Bitola <HelpTip term="gauge" /></th>
                <th>De → Para</th>
                <th>Ramo</th>
                <th className="right">Medida</th>
                <th className="right">Cortar com</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.wire.id} className={r.wire.bench.cut ? 'done' : ''}>
                  <td>
                    <input type="checkbox" className="big-check" aria-label={`${r.wire.label} cortado`} checked={r.wire.bench.cut} onChange={() => toggleWireBench(r.wire.id, 'cut')} />
                  </td>
                  <td><strong>{r.wire.label}</strong> <WireRings wire={r.wire} />{cableText(r.wire) && <small className="detail">{cableText(r.wire)}</small>}</td>
                  <td>
                    <span className="swatch-row">
                      <WireSwatch wire={r.wire} /> {wireColorText(r.wire)}
                    </span>
                  </td>
                  <td>{decimal(r.wire.gaugeMm2, 2)} mm²</td>
                  <td>{r.from.ref} → {r.to.ref}</td>
                  <td>{r.branch?.name ?? 'Sem ramo'}</td>
                  <td className="right">{r.wire.lengthMm} mm</td>
                  <td className="right"><strong className="cut">{r.cutMm} mm</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="footnote">
        A medida de corte soma a sobra das duas pontas e o caminho extra da torção <HelpTip term="twist" />. Confira o comprimento no veículo com um barbante antes de cortar.
      </p>
    </Page>
  );
};
