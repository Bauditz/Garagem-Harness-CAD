import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { GLOSSARY, GlossaryKey } from '../../learn/glossary';

const WIDTH = 280;

/** O "?" ao lado de um termo técnico. Abre com clique, toque ou teclado. */
export const HelpTip: React.FC<{ term: GlossaryKey }> = ({ term }) => {
  const entry = GLOSSARY[term];
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ left: 0, top: 0 });
  const button = useRef<HTMLButtonElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const id = useId();

  useLayoutEffect(() => {
    if (!open || !button.current || !bubble.current) return;
    const rect = button.current.getBoundingClientRect();
    const height = bubble.current.offsetHeight;
    const below = rect.bottom + 8 + height < window.innerHeight;
    setPosition({
      left: Math.max(8, Math.min(rect.left - 12, window.innerWidth - WIDTH - 8)),
      top: below ? rect.bottom + 8 : Math.max(8, rect.top - height - 8),
    });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('pointerdown', close);
    window.addEventListener('scroll', close, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        className="help-tip no-print"
        aria-label={`O que é ${entry.term}?`}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((o) => !o);
        }}
      >
        ?
      </button>
      {open &&
        createPortal(
          <div ref={bubble} id={id} role="tooltip" className="help-bubble" style={{ ...position, width: WIDTH }}>
            <strong>{entry.term}</strong>
            <p>{entry.short}</p>
          </div>,
          document.body
        )}
    </>
  );
};
