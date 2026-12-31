import React, { forwardRef, useRef } from 'react';
import { PinRef } from '../../engine/edit';
import {
  HEADER_HEIGHT, NODE_WIDTH, PIN_ROW_HEIGHT, canvasSize, nodeHeight, wirePath,
} from '../../engine/schematicLayout';
import { HarnessNode, HarnessProject, NodeKind, Wire } from '../../types/harness';
import { Selection } from '../../store/useUiStore';

interface Palette {
  background: string;
  grid: string;
  node: string;
  header: string;
  headerSelected: string;
  title: string;
  number: string;
  label: string;
  fuse: string;
  accent: Record<NodeKind, string>;
}

const SCREEN_ACCENT: Record<NodeKind, string> = {
  connector: '#22d3ee',
  moto_module: '#22d3ee',
  ecu: '#a78bfa',
  relay: '#fb7185',
  fusebox: '#fb7185',
  splice: '#fbbf24',
  battery: '#4ade80',
  ground_point: '#94a3b8',
  device: '#60a5fa',
};

const SCREEN: Palette = {
  background: '#0b1220',
  grid: '#24324a',
  node: '#131c2e',
  header: '#1f2c44',
  headerSelected: '#2b3d5c',
  title: '#f1f5f9',
  number: '#a9b8cd',
  label: '#e2e8f0',
  fuse: '#fda4af',
  accent: SCREEN_ACCENT,
};

/** No papel, fundo branco e traço escuro para gastar pouca tinta. */
const PAPER: Palette = {
  background: '#ffffff',
  grid: '#ffffff',
  node: '#ffffff',
  header: '#e2e8f0',
  headerSelected: '#e2e8f0',
  title: '#0f172a',
  number: '#334155',
  label: '#0f172a',
  fuse: '#b91c1c',
  accent: Object.fromEntries(Object.keys(SCREEN_ACCENT).map((kind) => [kind, '#334155'])) as Record<NodeKind, string>,
};

/** O que o simulador acende no desenho. */
export interface CanvasEnergy {
  hot: ReadonlySet<string>;
  ground: ReadonlySet<string>;
  burning: ReadonlySet<string>;
  /** Peças funcionando: carga ligada ou relé armado. */
  active: ReadonlySet<string>;
}

const DRAG_THRESHOLD_PX = 4;
const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

interface CanvasProps {
  project: HarnessProject;
  zoom: number;
  selection: Selection;
  /** Fios acesos: o circuito inteiro do fio selecionado. */
  litWires: ReadonlySet<string> | null;
  problemIds: ReadonlySet<string>;
  pendingPin: PinRef | null;
  hintPins: ReadonlySet<string>;
  onSelect: (selection: Selection) => void;
  onPin: (pin: PinRef) => void;
  /** Ausente quando o desenho é só para ver. */
  onMove?: (nodeId: string, x: number, y: number, dragId: string) => void;
  energy?: CanvasEnergy;
  paper?: boolean;
  /** Mostra só esta parte do desenho. */
  crop?: { x: number; y: number; width: number; height: number };
}

const glowOf = (energy: CanvasEnergy | undefined, wireId: string): string | null =>
  !energy
    ? null
    : energy.burning.has(wireId)
      ? '#f97316'
      : energy.hot.has(wireId)
        ? '#ef4444'
        : energy.ground.has(wireId)
          ? '#38bdf8'
          : null;

const WireShape = React.memo(function WireShape(props: {
  wire: Wire;
  path: string;
  selected: boolean;
  lit: boolean;
  dimmed: boolean;
  problem: boolean;
  glow: string | null;
  onSelect: (selection: Selection) => void;
}) {
  const { wire, path, selected, lit, dimmed, problem, glow, onSelect } = props;
  const width = Math.min(6, 2.4 + wire.gaugeMm2 * 0.6);
  return (
    <g
      className="wire"
      opacity={dimmed ? 0.15 : 1}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(selected ? null : { kind: 'wire', id: wire.id });
      }}
    >
      <title>{`${wire.label}: ${wire.gaugeMm2} mm², ${wire.baseColorName}`}</title>
      <path d={path} fill="none" stroke="transparent" strokeWidth={18} data-no-export />
      {glow && <path className="wire-glow" d={path} fill="none" stroke={glow} strokeWidth={width + 10} opacity={0.55} />}
      {(lit || problem) && (
        <path d={path} fill="none" stroke={lit ? '#22d3ee' : '#ef4444'} strokeWidth={width + 9} opacity={lit ? 0.4 : 0.3} />
      )}
      {/* Contorno claro: sem ele, o fio preto some no fundo escuro. */}
      <path d={path} fill="none" stroke="#64748b" strokeWidth={width + 2} strokeLinecap="round" />
      <path d={path} fill="none" stroke={wire.baseColor} strokeWidth={width} strokeLinecap="round" />
      {wire.stripeColor && (
        <path d={path} fill="none" stroke={wire.stripeColor} strokeWidth={width * 0.5} strokeDasharray="9 9" />
      )}
    </g>
  );
});

const NodeShape = React.memo(function NodeShape(props: {
  node: HarnessNode;
  selected: boolean;
  problem: boolean;
  active: boolean;
  movable: boolean;
  palette: Palette;
  pendingPinId: string | null;
  hintPins: ReadonlySet<string>;
  onPin: (pin: PinRef) => void;
  onGrab: (e: React.PointerEvent, node: HarnessNode) => void;
}) {
  const { node, selected, problem, active, movable, palette, pendingPinId, hintPins, onPin, onGrab } = props;
  const accent = palette.accent[node.kind];
  const height = nodeHeight(node.pins.length);
  return (
    <g transform={`translate(${node.x}, ${node.y})`} data-node={node.code}>
      {active && <rect x={-7} y={-7} width={NODE_WIDTH + 14} height={height + 14} rx={16} fill="#facc15" opacity={0.45} />}
      <rect
        width={NODE_WIDTH}
        height={height}
        rx={10}
        fill={palette.node}
        stroke={problem ? '#ef4444' : accent}
        strokeWidth={selected ? 3.5 : 1.5}
      />
      <g className={movable ? 'node-header' : 'node-title'} onPointerDown={(e) => onGrab(e, node)}>
        <rect x={1} y={1} width={NODE_WIDTH - 2} height={HEADER_HEIGHT} rx={9} fill={selected ? palette.headerSelected : palette.header} />
        <text x={12} y={18} fill={accent} fontSize={12} fontWeight={700}>
          {clip(node.code, 12)}
        </text>
        <text x={12} y={34} fill={palette.title} fontSize={12.5} fontWeight={600}>
          {clip(node.name, 31)}
        </text>
      </g>
      {node.pins.map((pin, i) => {
        const cy = HEADER_HEIGHT + i * PIN_ROW_HEIGHT + PIN_ROW_HEIGHT / 2;
        const pending = pendingPinId === pin.id;
        const hinted = hintPins.has(pin.id);
        const pick = () => onPin({ nodeId: node.id, pinId: pin.id });
        return (
          <g
            key={pin.id}
            className={`pin ${hinted ? 'hinted' : ''}`}
            role="button"
            tabIndex={0}
            aria-label={`Pino ${pin.number} de ${node.code}, ${pin.label}`}
            onClick={(e) => {
              e.stopPropagation();
              pick();
            }}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' && e.key !== ' ') return;
              e.preventDefault();
              pick();
            }}
          >
            <rect className="pin-row" x={2} y={cy - PIN_ROW_HEIGHT / 2} width={NODE_WIDTH - 4} height={PIN_ROW_HEIGHT} fill={pending ? '#713f12' : hinted ? '#164e63' : 'transparent'} />
            {[0, NODE_WIDTH].map((cx) => (
              <circle key={cx} cx={cx} cy={cy} r={pending || hinted ? 7.5 : 6} fill={pending || hinted ? '#facc15' : accent} stroke={palette.background} strokeWidth={1.5} />
            ))}
            <text x={14} y={cy + 4} fill={palette.number} fontSize={11.5} fontWeight={700}>
              {clip(pin.number, 5)}
            </text>
            <text x={52} y={cy + 4} fill={palette.label} fontSize={11.5}>
              {clip(pin.label, pin.fuseA ? 19 : 26)}
            </text>
            {pin.fuseA && (
              <text x={NODE_WIDTH - 14} y={cy + 4} fill={palette.fuse} fontSize={11.5} fontWeight={700} textAnchor="end">
                {String(pin.fuseA).replace('.', ',')} A
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
});

export const SchematicCanvas = forwardRef<SVGSVGElement, CanvasProps>(function SchematicCanvas(props, ref) {
  const { project, zoom, selection, litWires, problemIds, pendingPin, hintPins, onSelect, onPin, onMove, energy, paper, crop } = props;
  const palette = paper ? PAPER : SCREEN;
  const drag = useRef<{ nodeId: string; id: string; dx: number; dy: number; startX: number; startY: number; moved: boolean } | null>(null);
  const size = crop ?? { x: 0, y: 0, ...canvasSize(project) };
  const nodes = new Map(project.nodes.map((n) => [n.id, n]));

  const toCanvas = (svg: SVGSVGElement, e: React.PointerEvent) => {
    const rect = svg.getBoundingClientRect();
    return { x: (e.clientX - rect.left) / zoom + size.x, y: (e.clientY - rect.top) / zoom + size.y };
  };

  const grab = (e: React.PointerEvent, node: HarnessNode) => {
    if (e.button !== 0) return;
    const svg = (e.currentTarget as SVGGElement).ownerSVGElement!;
    const point = toCanvas(svg, e);
    svg.setPointerCapture(e.pointerId);
    drag.current = {
      nodeId: node.id,
      id: `drag-${node.id}-${e.timeStamp}`,
      dx: point.x - node.x,
      dy: point.y - node.y,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
    };
  };

  return (
    <svg
      ref={ref}
      className="schematic-svg"
      width={size.width * zoom}
      height={size.height * zoom}
      viewBox={`${size.x} ${size.y} ${size.width} ${size.height}`}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || !onMove) return;
        if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < DRAG_THRESHOLD_PX) return;
        d.moved = true;
        const point = toCanvas(e.currentTarget, e);
        onMove?.(d.nodeId, Math.round(point.x - d.dx), Math.round(point.y - d.dy), d.id);
      }}
      onPointerUp={() => {
        const d = drag.current;
        drag.current = null;
        if (d && !d.moved) onSelect({ kind: 'node', id: d.nodeId });
      }}
      onPointerCancel={() => (drag.current = null)}
      onClick={(e) => {
        if ((e.target as Element).hasAttribute('data-background')) onSelect(null);
      }}
    >
      <defs>
        <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="1" fill={palette.grid} />
        </pattern>
      </defs>
      <rect x={size.x} y={size.y} width={size.width} height={size.height} fill={palette.background} />
      {!paper && <rect x={size.x} y={size.y} width={size.width} height={size.height} fill="url(#grid)" data-background />}
      {project.wires.map((wire) => {
        const from = nodes.get(wire.fromNodeId);
        const to = nodes.get(wire.toNodeId);
        if (!from || !to) return null;
        const lit = litWires?.has(wire.id) ?? false;
        return (
          <WireShape
            key={wire.id}
            wire={wire}
            path={wirePath(wire, from, to)}
            selected={selection?.kind === 'wire' && selection.id === wire.id}
            lit={lit}
            dimmed={litWires !== null && !lit}
            problem={problemIds.has(wire.id)}
            glow={glowOf(energy, wire.id)}
            onSelect={onSelect}
          />
        );
      })}
      {project.nodes.map((node) => (
        <NodeShape
          key={node.id}
          node={node}
          selected={selection?.kind === 'node' && selection.id === node.id}
          problem={problemIds.has(node.id)}
          active={energy?.active.has(node.id) ?? false}
          movable={onMove !== undefined}
          palette={palette}
          pendingPinId={pendingPin?.nodeId === node.id ? pendingPin.pinId : null}
          hintPins={hintPins}
          onPin={onPin}
          onGrab={grab}
        />
      ))}
    </svg>
  );
});
