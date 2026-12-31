import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { contentBox } from '../../engine/schematicLayout';
import { useHarnessStore } from '../../store/useHarnessStore';

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2.5;
const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));

/** Aproximar, afastar e mover o desenho com mouse, roda, dedo ou pinça. */
export function useCanvasView() {
  const viewport = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const zoomNow = useRef(1);
  /** Rolagem a aplicar quando o desenho já estiver no tamanho novo. */
  const pendingScroll = useRef<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    if (!pendingScroll.current) return;
    viewport.current?.scrollTo(pendingScroll.current);
    pendingScroll.current = null;
  }, [zoom]);

  /** Muda a escala mantendo parado o ponto da tela em (px, py). Sem ponto, vale o centro. */
  const zoomTo = useCallback((target: number, px?: number, py?: number) => {
    const box = viewport.current;
    const next = clampZoom(target);
    if (!box || next === zoomNow.current) return;
    const [ax, ay] = [px ?? box.clientWidth / 2, py ?? box.clientHeight / 2];
    const ratio = next / zoomNow.current;
    const from = pendingScroll.current ?? { left: box.scrollLeft, top: box.scrollTop };
    pendingScroll.current = { left: (from.left + ax) * ratio - ax, top: (from.top + ay) * ratio - ay };
    zoomNow.current = next;
    setZoom(next);
  }, []);

  const fit = useCallback(() => {
    const box = viewport.current;
    if (!box) return;
    const area = contentBox(useHarnessStore.getState().getActiveProject());
    const next = clampZoom(Math.min(box.clientWidth / area.width, box.clientHeight / area.height, 1));
    const scroll = { left: area.x * next, top: area.y * next };
    if (next === zoomNow.current) box.scrollTo(scroll);
    else {
      pendingScroll.current = scroll;
      zoomNow.current = next;
      setZoom(next);
    }
  }, []);
  useEffect(fit, [fit]);

  useEffect(() => {
    const box = viewport.current;
    if (!box) return;
    const local = (x: number, y: number) => {
      const rect = box.getBoundingClientRect();
      return [x - rect.left, y - rect.top] as const;
    };
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      zoomTo(zoomNow.current * (e.deltaY < 0 ? 1.1 : 0.9), ...local(e.clientX, e.clientY));
    };

    let pinch: { distance: number; zoom: number } | null = null;
    const spread = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onTouchStart = (e: TouchEvent) => {
      pinch = e.touches.length === 2 ? { distance: spread(e.touches), zoom: zoomNow.current } : null;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault();
      const [a, b] = [e.touches[0], e.touches[1]];
      zoomTo(
        pinch.zoom * (spread(e.touches) / pinch.distance),
        ...local((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2)
      );
    };
    const onTouchEnd = () => (pinch = null);

    // Mouse: arrastar o fundo move o desenho. No toque, a rolagem do próprio navegador já faz isso.
    let pan: { x: number; y: number; left: number; top: number } | null = null;
    const onDown = (e: PointerEvent) => {
      const onBackground = (e.target as Element).hasAttribute('data-background');
      if (e.pointerType !== 'mouse' || (e.button !== 1 && !(e.button === 0 && onBackground))) return;
      if (e.button === 1) e.preventDefault();
      pan = { x: e.clientX, y: e.clientY, left: box.scrollLeft, top: box.scrollTop };
    };
    const onMove = (e: PointerEvent) => {
      if (!pan) return;
      box.scrollTo(pan.left + pan.x - e.clientX, pan.top + pan.y - e.clientY);
    };
    const onUp = () => (pan = null);

    box.addEventListener('wheel', onWheel, { passive: false });
    box.addEventListener('touchstart', onTouchStart, { passive: true });
    box.addEventListener('touchmove', onTouchMove, { passive: false });
    box.addEventListener('touchend', onTouchEnd);
    box.addEventListener('touchcancel', onTouchEnd);
    box.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      box.removeEventListener('wheel', onWheel);
      box.removeEventListener('touchstart', onTouchStart);
      box.removeEventListener('touchmove', onTouchMove);
      box.removeEventListener('touchend', onTouchEnd);
      box.removeEventListener('touchcancel', onTouchEnd);
      box.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [zoomTo]);

  return { viewport, zoom, zoomTo, fit };
}

export type CanvasView = ReturnType<typeof useCanvasView> & { viewport: React.RefObject<HTMLDivElement> };
