import { Cable, Download } from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PinRef } from '../../engine/edit';
import { downloadTextFile, safeFileName, svgToFile } from '../../engine/exporters';
import { wiresInSameNet } from '../../engine/nets';
import { contentBox } from '../../engine/schematicLayout';
import { getIssues, useProject } from '../../store/derived';
import { useHarnessStore } from '../../store/useHarnessStore';
import { Selection, useUiStore } from '../../store/useUiStore';
import { deleteNodeWithUndo, deleteWireWithUndo } from '../actions';
import { plural } from '../../format';
import { GuidePanel, useGuidePins } from './GuidePanel';
import { Library } from './Library';
import { NodeInspector } from './NodeInspector';
import { SchematicCanvas } from './SchematicCanvas';
import { WireInspector } from './WireInspector';
import { ZoomButtons } from './ZoomButtons';
import { useCanvasView } from './useCanvasView';

export const SchematicTab: React.FC = () => {
  const project = useProject();
  const issues = getIssues(project);
  const { addNode, moveNode, connect } = useHarnessStore.getState();
  const selection = useUiStore((s) => s.selection);
  const { select, toast } = useUiStore.getState();
  const [pendingPin, setPendingPin] = useState<PinRef | null>(null);
  const view = useCanvasView();
  const { viewport, zoom, fit } = view;
  const svg = useRef<SVGSVGElement>(null);
  const guidePins = useGuidePins();

  const selectedWire = selection?.kind === 'wire' ? project.wires.find((w) => w.id === selection.id) : undefined;
  const selectedNode = selection?.kind === 'node' ? project.nodes.find((n) => n.id === selection.id) : undefined;
  const litWires = useMemo(
    () => (selectedWire ? wiresInSameNet(project, selectedWire.id) : null),
    [project, selectedWire]
  );
  const problemIds = useMemo(
    () => new Set(issues.filter((i) => i.severity === 'error').flatMap((i) => [i.wireId ?? '', i.nodeId ?? ''])),
    [issues]
  );

  // Quem chega pela Conferência precisa ver o item, mesmo em um desenho grande.
  useEffect(() => {
    const target = selectedNode ?? project.nodes.find((n) => n.id === selectedWire?.fromNodeId);
    const box = viewport.current;
    if (!target || !box) return;
    const [x, y] = [target.x * zoom, target.y * zoom];
    const visible =
      x >= box.scrollLeft && x < box.scrollLeft + box.clientWidth - 80 &&
      y >= box.scrollTop && y < box.scrollTop + box.clientHeight - 80;
    if (!visible) box.scrollTo({ left: x - 80, top: y - 80, behavior: 'smooth' });
    // Só quando a seleção muda: arrastar não deve mexer na rolagem.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selection?.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).matches?.('input, textarea, select');
      if (e.key === 'Escape') {
        setPendingPin(null);
        if (!typing) select(null);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && !typing && selection) {
        e.preventDefault();
        if (selection.kind === 'wire') deleteWireWithUndo(selection.id);
        else deleteNodeWithUndo(selection.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selection, select]);

  const handleSelect = useCallback(
    (next: Selection) => {
      setPendingPin(null);
      select(next);
    },
    [select]
  );

  const pendingNode = project.nodes.find((n) => n.id === pendingPin?.nodeId);
  const pending = pendingNode?.pins.some((p) => p.id === pendingPin?.pinId) ? pendingPin : null;

  const handlePin = useCallback(
    (pin: PinRef) => {
      if (!pending) {
        setPendingPin(pin);
        return;
      }
      setPendingPin(null);
      if (pending.pinId === pin.pinId) return;
      const exists = useHarnessStore
        .getState()
        .getActiveProject()
        .wires.some(
          (w) =>
            (w.fromPinId === pending.pinId && w.toPinId === pin.pinId) ||
            (w.fromPinId === pin.pinId && w.toPinId === pending.pinId)
        );
      if (exists) {
        toast('Esses dois pinos já estão ligados.', { tone: 'error' });
        return;
      }
      const wireId = connect(pending, pin);
      // Na aula, o painel de detalhes tiraria a atenção do próximo passo.
      const inGuide = Boolean(useHarnessStore.getState().getActiveProject().guideId);
      select(wireId && !inGuide ? { kind: 'wire', id: wireId } : null);
    },
    [pending, connect, select, toast]
  );

  return (
    <div className="schematic">
      <Library onAdd={(tpl) => select({ kind: 'node', id: addNode(tpl) })} onCircuitAdded={() => requestAnimationFrame(fit)} />
      <div className="canvas-column">
        <GuidePanel />
        <div className="canvas-toolbar">
          <span className={`hint ${pending ? 'active' : ''}`}>
            <Cable size={15} />
            {pending
              ? 'Agora clique no pino de destino. Esc cancela.'
              : litWires && litWires.size > 1
                ? `Circuito inteiro aceso: ${plural(litWires.size, 'fio', 'fios')} ligados entre si.`
                : 'Clique em dois pinos para ligar um fio. Arraste a peça pelo título.'}
          </span>
          <div className="button-pair">
            <ZoomButtons view={view} />
            <button
              className="btn small"
              title="Baixar o desenho em SVG, para imprimir ou abrir em outro programa"
              onClick={() =>
                svg.current &&
                downloadTextFile(`esquema-${safeFileName(project.name)}.svg`, svgToFile(svg.current, contentBox(project)), 'image/svg+xml')
              }
            >
              <Download size={14} /> SVG
            </button>
          </div>
        </div>
        <div className="canvas-row">
          <div className="viewport" ref={viewport}>
            {project.nodes.length === 0 && !project.guideId && (
              <div className="canvas-empty">
                <strong>Comece escolhendo a bateria</strong>
                <p>Clique em uma peça na lista para colocá-la aqui, ou insira um circuito pronto.</p>
              </div>
            )}
            <SchematicCanvas
              ref={svg}
              project={project}
              zoom={zoom}
              selection={selection}
              litWires={litWires}
              problemIds={problemIds}
              pendingPin={pending}
              hintPins={guidePins}
              onSelect={handleSelect}
              onPin={handlePin}
              onMove={moveNode}
            />
          </div>
          {selectedWire && <WireInspector key={selectedWire.id} wire={selectedWire} />}
          {selectedNode && <NodeInspector key={selectedNode.id} node={selectedNode} />}
        </div>
      </div>
    </div>
  );
};
