import React from 'react';
import { HarnessAnalysis } from '../engine/analysis';
import { A4, PAGE_MARGIN, PAGE_OVERLAP, PlacedBranch, SheetPlan, boardBounds } from '../engine/formboard';
import { decimal } from '../format';

/** O desenho do chicote, em milímetros. Serve para a miniatura e para cada folha. */
const Harness: React.FC<{ placed: PlacedBranch[]; branches: HarnessAnalysis['branches']; codes: Map<string, string[]> }> = ({
  placed,
  branches,
  codes,
}) => (
  <>
    {placed.map((p) => {
      const od = branches.find((b) => b.branch.id === p.branch.id)?.analysis.bundleOdMm ?? 0;
      const { start, end, branch } = p;
      const angle = (Math.atan2(end.y - start.y, end.x - start.x) * 180) / Math.PI;
      // Texto de cabeça para baixo é difícil de ler na bancada.
      const flip = Math.abs(angle) > 90 ? 180 : 0;
      const label = `${branch.name}, ${branch.lengthMm} mm`;
      // Repetido a cada 180 mm: cada folha mostra de que ramo é aquele trecho.
      const count = Math.max(1, Math.round(branch.lengthMm / 180));
      const marks = Array.from({ length: count }, (_, i) => (i + 0.5) / count);
      return (
        <g key={branch.id}>
          <line x1={start.x} y1={start.y} x2={end.x} y2={end.y} stroke="#cbd5e1" strokeWidth={Math.max(3, od)} />
          <line x1={start.x} y1={start.y} x2={end.x} y2={end.y} stroke="#0f172a" strokeWidth={0.5} />
          {Array.from({ length: Math.floor(branch.lengthMm / 50) + 1 }, (_, i) => {
            const t = (i * 50) / branch.lengthMm;
            const [x, y] = [start.x + (end.x - start.x) * t, start.y + (end.y - start.y) * t];
            return (
              <g key={i} transform={`translate(${x} ${y}) rotate(${angle})`}>
                <line y1={-4} y2={4} stroke="#0f172a" strokeWidth={0.4} />
                {i % 2 === 0 && i > 0 && (
                  <text y={flip ? 9 : -5.5} fontSize={3.2} textAnchor="middle" fill="#475569" transform={`rotate(${flip})`}>
                    {i * 50}
                  </text>
                )}
              </g>
            );
          })}
          {marks.map((t) => (
            <text
              key={t}
              transform={`translate(${start.x + (end.x - start.x) * t} ${start.y + (end.y - start.y) * t}) rotate(${angle + flip})`}
              y={Math.max(3, od) / 2 + 9}
              fontSize={4.5}
              fontWeight={700}
              textAnchor="middle"
              fill="#0f172a"
            >
              {label}
            </text>
          ))}
          <circle cx={start.x} cy={start.y} r={3} fill="#fff" stroke="#b45309" strokeWidth={0.8} />
          <circle cx={end.x} cy={end.y} r={3} fill="#fff" stroke="#b45309" strokeWidth={0.8} />
          <text
            transform={`translate(${end.x} ${end.y}) rotate(${angle + flip})`}
            x={flip ? 2 : -2}
            y={-Math.max(3, od) / 2 - 11}
            textAnchor={flip ? 'start' : 'end'}
            fontSize={4}
            fill="#b45309"
          >
            {(codes.get(branch.id) ?? []).join(', ')}
          </text>
        </g>
      );
    })}
  </>
);

/** Peças ligadas por fios de cada ramo, para lembrar o que vai na ponta. */
export function codesByBranch(analysis: HarnessAnalysis): Map<string, string[]> {
  const codes = new Map<string, Set<string>>();
  for (const { wire, from, to } of analysis.rows) {
    const set = codes.get(wire.branchId) ?? new Set<string>();
    for (const end of [from, to]) if (end.node) set.add(end.node.code);
    codes.set(wire.branchId, set);
  }
  return new Map([...codes].map(([id, set]) => [id, [...set]]));
}

interface SheetProps {
  placed: PlacedBranch[];
  plan: SheetPlan;
  analysis: HarnessAnalysis;
}

export const SheetMap: React.FC<SheetProps> = ({ placed, plan, analysis }) => {
  const b = boardBounds(placed);
  const pages = plan.pages;
  const right = Math.max(b.x + b.width, ...pages.map((p) => p.view.x + p.view.width));
  const bottom = Math.max(b.y + b.height, ...pages.map((p) => p.view.y + p.view.height));
  const font = Math.max(12, (right - b.x) / 45);
  return (
    <svg className="sheet-map" viewBox={`${b.x} ${b.y} ${right - b.x} ${bottom - b.y}`} role="img" aria-label="Como as folhas se juntam">
      {pages.map((p) => (
        <g key={p.name}>
          <rect x={p.view.x} y={p.view.y} width={p.view.width} height={p.view.height} fill="#fff7ed" fillOpacity={0.7} stroke="#b45309" strokeWidth={1.5} strokeDasharray="8 5" />
          <text x={p.view.x + font * 0.6} y={p.view.y + font * 1.3} fontSize={font} fontWeight={700} fill="#b45309">
            {p.name}
          </text>
        </g>
      ))}
      <Harness placed={placed} branches={analysis.branches} codes={new Map()} />
    </svg>
  );
};

export const Sheets: React.FC<SheetProps & { title: string }> = ({ placed, plan, analysis, title }) => {
  const size = A4[plan.orientation];
  const codes = codesByBranch(analysis);
  return (
    <div className={`sheets ${plan.orientation}`}>
      {plan.pages.map((page) => {
        const { view } = page;
        const neighbour = (column: number, row: number) => plan.pages.find((p) => p.column === column && p.row === row)?.name;
        const right = neighbour(page.column + 1, page.row);
        const below = neighbour(page.column, page.row + 1);
        const edge = { x: PAGE_MARGIN + view.width, y: PAGE_MARGIN + view.height };
        return (
          <svg key={page.name} className="sheet" preserveAspectRatio="xMinYMin slice" viewBox={`0 0 ${size.width} ${size.height}`} style={{ width: `${size.width}mm`, height: `${size.height}mm` }} role="img" aria-label={`Folha ${page.name}`}>
            <defs>
              <clipPath id={`clip-${page.name}`}>
                <rect x={PAGE_MARGIN} y={PAGE_MARGIN} width={view.width} height={view.height} />
              </clipPath>
            </defs>
            <rect width={size.width} height={size.height} fill="#fff" />
            <g clipPath={`url(#clip-${page.name})`}>
              <g transform={`translate(${PAGE_MARGIN - view.x} ${PAGE_MARGIN - view.y})`}>
                <Harness placed={placed} branches={analysis.branches} codes={codes} />
              </g>
            </g>
            <rect x={PAGE_MARGIN} y={PAGE_MARGIN} width={view.width} height={view.height} fill="none" stroke="#94a3b8" strokeWidth={0.2} />
            {right && (
              <>
                <line x1={edge.x - PAGE_OVERLAP} x2={edge.x - PAGE_OVERLAP} y1={PAGE_MARGIN} y2={edge.y} stroke="#b45309" strokeWidth={0.3} strokeDasharray="3 2" />
                <text transform={`translate(${edge.x - 3} ${PAGE_MARGIN + 22}) rotate(90)`} fontSize={3.5} fill="#b45309">
                  Cole a folha {right} até a linha tracejada
                </text>
              </>
            )}
            {below && (
              <>
                <line y1={edge.y - PAGE_OVERLAP} y2={edge.y - PAGE_OVERLAP} x1={PAGE_MARGIN} x2={edge.x} stroke="#b45309" strokeWidth={0.3} strokeDasharray="3 2" />
                <text x={PAGE_MARGIN + 22} y={edge.y - 3} fontSize={3.5} fill="#b45309">
                  Cole a folha {below} até a linha tracejada
                </text>
              </>
            )}
            <text x={PAGE_MARGIN + 3} y={PAGE_MARGIN + 9} fontSize={8} fontWeight={700} fill="#b45309">
              {page.name}
            </text>
            <text x={PAGE_MARGIN + 136} y={PAGE_MARGIN + 7} fontSize={3} fill="#475569">
              {title}, tamanho real
            </text>
            <g transform={`translate(${PAGE_MARGIN + 30} ${PAGE_MARGIN + 6})`}>
              <line x2={100} stroke="#0f172a" strokeWidth={0.4} />
              {Array.from({ length: 11 }, (_, i) => (
                <line key={i} x1={i * 10} x2={i * 10} y2={i % 5 === 0 ? 3 : 2} stroke="#0f172a" strokeWidth={0.4} />
              ))}
              <text y={6.5} fontSize={3} fill="#0f172a">
                Meça: esta régua precisa ter {decimal(100)} mm
              </text>
            </g>
          </svg>
        );
      })}
    </div>
  );
};
