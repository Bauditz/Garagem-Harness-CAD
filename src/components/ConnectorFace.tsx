import React from 'react';
import { HarnessNode, Wire } from '../types/harness';

const CELL = 62;

interface ConnectorFaceProps {
  node: HarnessNode;
  rows: string[][];
  wireAt: (pinId: string) => Wire | undefined;
  /** Trava desenhada em cima, quando a orientação é conhecida. */
  latch: boolean;
  title: string;
  /** Fundo branco, para gastar pouca tinta. */
  paper?: boolean;
}

/** Desenho do conector visto de frente, com a cor do fio de cada via. */
export const ConnectorFace: React.FC<ConnectorFaceProps> = ({ node, rows, wireAt, latch, title, paper }) => {
  const columns = Math.max(1, ...rows.map((r) => r.length));
  const width = columns * CELL + 28;
  const height = rows.length * CELL + 28;
  return (
    <svg className={`connector-face ${rows.length > 10 ? 'tall' : ''}`} viewBox={`0 -16 ${width} ${height + 16}`} style={{ maxWidth: width * (rows.length > 10 ? 0.75 : 1.25) }} role="img" aria-label={title}>
      {latch && <rect x={width / 2 - 26} y={-12} width={52} height={18} rx={4} fill="#64748b" />}
      <rect x={2} y={2} width={width - 4} height={height - 4} rx={14} fill={paper ? '#ffffff' : '#1f2937'} stroke="#94a3b8" strokeWidth={2} />
      {rows.map((row, r) => {
        const offset = ((columns - row.length) * CELL) / 2;
        return row.map((number, c) => {
          const pin = node.pins.find((p) => p.number === number);
          if (!number) return null;
          const wire = pin && wireAt(pin.id);
          const cx = 14 + offset + c * CELL + CELL / 2;
          const cy = 14 + r * CELL + CELL / 2;
          return (
            <g key={number} opacity={pin ? 1 : 0.4}>
              <title>{`Pino ${number}: ${pin?.label ?? 'fora deste desenho'}${wire ? `, fio ${wire.label}` : ', sem fio'}`}</title>
              <circle cx={cx} cy={cy - 6} r={17} fill={wire?.baseColor ?? (paper ? '#ffffff' : '#0b1220')} stroke={wire && !paper ? '#e2e8f0' : '#64748b'} strokeWidth={2} strokeDasharray={wire ? undefined : '4 3'} />
              {wire?.stripeColor && <line x1={cx - 12} x2={cx + 12} y1={cy - 6} y2={cy - 6} stroke={wire.stripeColor} strokeWidth={7} />}
              <text x={cx} y={cy + 27} textAnchor="middle" fontSize={14} fontWeight={700} fill={paper ? '#0f172a' : '#f8fafc'}>
                {number}
              </text>
            </g>
          );
        });
      })}
    </svg>
  );
};
