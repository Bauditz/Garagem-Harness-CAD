import { Download, Printer } from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';
import { HarnessAnalysis, WireEnd, WireRow } from '../../engine/analysis';
import { downloadTextFile, safeFileName, svgToFile } from '../../engine/exporters';
import { PlacedBranch, layoutFormboard, planSheets } from '../../engine/formboard';
import { getAnalysis, useProject } from '../../store/derived';
import { useHarnessStore } from '../../store/useHarnessStore';
import { SheetMap, Sheets } from '../FormboardSheets';
import { NumberField } from '../ui/Fields';
import { decimal, plural } from '../../format';
import { HelpTip } from '../ui/HelpTip';
import { EmptyState, Page } from '../ui/Page';
import { WireRings } from '../ui/WireColor';

const ROW_HEIGHT = 92;
const WIDTH = 920;
const LEFT = 40;
const MAX_LINE = 620;

/** Um desenho por ramo, em escala entre si, com a altura que a quantidade de ramos pedir. */
export const FormboardDrawing = React.forwardRef<SVGSVGElement, { branches: HarnessAnalysis['branches'] }>(
  function FormboardDrawing({ branches }, ref) {
    const longest = Math.max(1, ...branches.map((b) => b.branch.lengthMm));
    const height = branches.length * ROW_HEIGHT + 24;
    return (
      <svg ref={ref} className="formboard" viewBox={`0 0 ${WIDTH} ${height}`} role="img" aria-label="Gabarito dos ramos">
        <rect width={WIDTH} height={height} fill="#ffffff" />
        {branches.map(({ branch, analysis }, i) => {
          const y = 48 + i * ROW_HEIGHT;
          const end = LEFT + Math.max(60, (branch.lengthMm / longest) * MAX_LINE);
          const thickness = Math.max(4, Math.min(18, analysis.bundleOdMm * 1.2));
          return (
            <g key={branch.id} data-branch={branch.name}>
              <text x={LEFT} y={y - 18} fontSize={14} fontWeight={700} fill="#0f172a">
                {branch.name}
              </text>
              <line x1={LEFT} x2={end} y1={y} y2={y} stroke="#334155" strokeWidth={thickness} />
              {[LEFT, end].map((x) => (
                <circle key={x} cx={x} cy={y} r={8} fill="#fff" stroke="#b45309" strokeWidth={3} />
              ))}
              <text x={end + 18} y={y + 5} fontSize={14} fontWeight={700} fill="#b45309">
                {branch.lengthMm} mm
              </text>
              <text x={LEFT} y={y + 25} fontSize={12} fill="#475569">
                {analysis.wireCount === 0
                  ? 'Sem fios'
                  : `${plural(analysis.wireCount, 'fio', 'fios')}, feixe de ${decimal(analysis.bundleOdMm)} mm, curva mínima de ${analysis.minBendRadiusMm} mm, ${analysis.sleevingLabel}`}
              </text>
            </g>
          );
        })}
      </svg>
    );
  }
);

const Label: React.FC<{ row: WireRow; here: WireEnd; there: WireEnd }> = ({ row, here, there }) => (
  <div className="wire-label">
    <span className="label-color" style={{ background: row.wire.baseColor }}>
      {row.wire.stripeColor && <i style={{ background: row.wire.stripeColor }} />}
    </span>
    <div>
      <strong>{row.wire.label} <WireRings wire={row.wire} /></strong>
      <span>
        Aqui <b>{here.ref}</b>, vai para {there.ref}
      </span>
      <small>{decimal(row.wire.gaugeMm2, 2)} mm²</small>
    </div>
  </div>
);

export const LabelSheet: React.FC<{ rows: WireRow[] }> = ({ rows }) => (
  <div className="labels">
    {rows.flatMap((r) => [
      <Label key={`${r.wire.id}-a`} row={r} here={r.from} there={r.to} />,
      <Label key={`${r.wire.id}-b`} row={r} here={r.to} there={r.from} />,
    ])}
  </div>
);

type View = 'measures' | 'real' | 'labels';

const BranchPlacement: React.FC<{ placed: PlacedBranch[] }> = ({ placed }) => {
  const updateBranch = useHarnessStore((s) => s.updateBranch);
  return (
    <div className="table-wrap no-print">
      <table>
        <thead>
          <tr>
            <th>Ramo</th>
            <th>Sai de</th>
            <th>A quantos mm do começo</th>
            <th>Ângulo (graus)</th>
          </tr>
        </thead>
        <tbody>
          {placed.map(({ branch, parent, attachMm, angleDeg }, i) => (
            <tr key={branch.id}>
              <td><strong>{branch.name}</strong>, {branch.lengthMm} mm</td>
              <td>
                {i === 0 && !parent ? (
                  'Ramo principal'
                ) : (
                  <select
                    aria-label={`De onde sai ${branch.name}`}
                    value={parent?.id ?? ''}
                    onChange={(e) => updateBranch(branch.id, { parentId: e.target.value })}
                  >
                    <option value="">Separado dos outros</option>
                    {placed.filter((p) => p.branch.id !== branch.id).map((p) => (
                      <option key={p.branch.id} value={p.branch.id}>{p.branch.name}</option>
                    ))}
                  </select>
                )}
              </td>
              <td>
                {parent && (
                  <NumberField
                    aria-label={`Saída de ${branch.name}`}
                    value={attachMm}
                    max={parent.lengthMm}
                    onChange={(v) => updateBranch(branch.id, { attachMm: v })}
                  />
                )}
              </td>
              <td>
                <NumberField
                  aria-label={`Ângulo de ${branch.name}`}
                  value={angleDeg}
                  min={-180}
                  max={180}
                  onChange={(v) => updateBranch(branch.id, { angleDeg: v })}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export const FormboardTab: React.FC = () => {
  const project = useProject();
  const analysis = getAnalysis(project);
  const { branches, rows } = analysis;
  const svg = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<View>('measures');
  const placed = useMemo(() => layoutFormboard(project.branches), [project.branches]);
  const plan = useMemo(() => planSheets(placed), [placed]);

  return (
    <Page
      title={<>Gabarito e etiquetas <HelpTip term="formboard" /></>}
      intro="Escolha o que imprimir: um resumo das medidas, o chicote em tamanho real ou as etiquetas dos fios."
      actions={
        <>
          {view === 'measures' && (
            <button
              className="btn"
              onClick={() =>
                svg.current &&
                downloadTextFile(`gabarito-${safeFileName(project.name)}.svg`, svgToFile(svg.current), 'image/svg+xml')
              }
            >
              <Download size={16} /> SVG
            </button>
          )}
          <button className="btn primary" onClick={() => window.print()}>
            <Printer size={16} /> Imprimir
          </button>
        </>
      }
    >
      <div className="segmented large no-print" role="group" aria-label="O que imprimir">
        <button aria-pressed={view === 'measures'} onClick={() => setView('measures')}>Medidas</button>
        <button aria-pressed={view === 'real'} onClick={() => setView('real')}>Tamanho real</button>
        <button aria-pressed={view === 'labels'} onClick={() => setView('labels')}>Etiquetas</button>
      </div>

      {view === 'measures' && (
        <section className="paper">
          <h2>{project.name}: medidas dos ramos</h2>
          <FormboardDrawing ref={svg} branches={branches} />
          <p>O desenho mostra a proporção entre os ramos. Na bancada, siga as medidas em milímetros.</p>
        </section>
      )}

      {view === 'real' && (
        <>
          <p className="note no-print">
            <span>
              São {plural(plan.pages.length, 'folha A4', 'folhas A4')}. Ao imprimir, escolha escala 100% e sem margens, e nunca “Ajustar à página”. Meça a régua de 100 mm de uma folha antes de usar as outras.
            </span>
          </p>
          <BranchPlacement placed={placed} />
          <section className="paper no-print">
            <h2>Como as folhas se juntam</h2>
            <SheetMap placed={placed} plan={plan} analysis={analysis} />
          </section>
          <h2 className="no-print">Folhas</h2>
          <Sheets placed={placed} plan={plan} analysis={analysis} title={project.name} />
        </>
      )}

      {view === 'labels' &&
        (rows.length > 0 ? (
          <section className="paper">
            <h2>{project.name}: etiquetas</h2>
            <LabelSheet rows={rows} />
          </section>
        ) : (
          <EmptyState title="Nenhuma etiqueta" text="Cada fio do desenho gera duas etiquetas, uma por ponta." />
        ))}
    </Page>
  );
};
