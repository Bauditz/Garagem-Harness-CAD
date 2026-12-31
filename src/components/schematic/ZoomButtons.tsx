import { Maximize, Minus, Plus } from 'lucide-react';
import React from 'react';
import { CanvasView } from './useCanvasView';

export const ZoomButtons: React.FC<{ view: Pick<CanvasView, 'zoom' | 'zoomTo' | 'fit'> }> = ({ view }) => (
  <>
    <button className="btn icon" onClick={() => view.zoomTo(view.zoom / 1.2)} aria-label="Diminuir" title="Diminuir">
      <Minus size={16} />
    </button>
    <span className="zoom">{Math.round(view.zoom * 100)}%</span>
    <button className="btn icon" onClick={() => view.zoomTo(view.zoom * 1.2)} aria-label="Aumentar" title="Aumentar">
      <Plus size={16} />
    </button>
    <button className="btn small" onClick={view.fit}>
      <Maximize size={14} /> Ver tudo
    </button>
  </>
);
