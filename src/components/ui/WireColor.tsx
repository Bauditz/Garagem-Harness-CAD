import { Star } from 'lucide-react';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AUTOMOTIVE_COLORS, colorName } from '../../catalog/colors';
import { useProject } from '../../store/derived';
import { useHarnessStore } from '../../store/useHarnessStore';
import { Wire } from '../../types/harness';

export const WireSwatch: React.FC<{ wire: Wire; large?: boolean }> = ({ wire, large }) => (
  <span className={`swatch ${large ? 'large' : ''}`} style={{ background: wire.baseColor }}>
    {wire.stripeColor && <i style={{ background: wire.stripeColor }} />}
  </span>
);

export const wireColorText = (wire: Wire) =>
  [wire.baseColorName, wire.stripeColorName].filter(Boolean).join(' com listra ');

/** Anéis de identificação, na ordem em que vão no fio. */
export const WireRings: React.FC<{ wire: Wire }> = ({ wire }) =>
  wire.rings?.length ? (
    <span className="rings" title={`Anéis: ${wire.rings.map((r) => r.name).join(', ')}`}>
      {wire.rings.map((r, i) => (
        <i key={i} style={{ background: r.hex }} />
      ))}
    </span>
  ) : null;

/** "Blindado, par trançado", ou vazio para um fio comum. */
export const cableText = (wire: Wire) =>
  [wire.twistedPairGroup && 'par trançado', wire.shielded && 'blindado'].filter(Boolean).join(', ');

interface SwatchGridProps {
  label: string;
  value: string | null;
  allowNone?: boolean;
  onPick: (hex: string | null) => void;
}

const SwatchGrid: React.FC<SwatchGridProps> = ({ label, value, allowNone, onPick }) => {
  const favorites = useProject().favoriteColors;
  const same = (hex: string) => value?.toLowerCase() === hex.toLowerCase();
  const button = (hex: string, name: string) => (
    <button
      key={hex + name}
      type="button"
      className={`color-dot ${same(hex) ? 'active' : ''}`}
      style={{ background: hex }}
      title={name}
      aria-label={name}
      aria-pressed={same(hex)}
      onClick={() => onPick(hex)}
    />
  );
  return (
    <fieldset className="swatch-grid">
      <legend>{label}</legend>
      <div className="dots">
        {allowNone && (
          <button
            type="button"
            className={`color-dot none ${value === null ? 'active' : ''}`}
            title="Sem listra"
            aria-label="Sem listra"
            aria-pressed={value === null}
            onClick={() => onPick(null)}
          />
        )}
        {AUTOMOTIVE_COLORS.map((c) => button(c.hex, c.name))}
      </div>
      {favorites.length > 0 && (
        <div className="dots">
          <span className="dots-label">
            <Star size={12} /> Favoritas
          </span>
          {favorites.map((c) => button(c.hex, c.name))}
        </div>
      )}
      <label className="custom-color">
        <input
          type="color"
          value={value ?? '#f8fafc'}
          onChange={(e) => onPick(e.target.value)}
        />
        Outra cor
      </label>
    </fieldset>
  );
};

/** Escolha da cor do fio: cores automotivas, favoritas da pessoa ou qualquer outra. */
export const WireColorEditor: React.FC<{ wire: Wire }> = ({ wire }) => {
  const favorites = useProject().favoriteColors;
  const updateWire = useHarnessStore((s) => s.updateWire);
  const addFavorite = useHarnessStore((s) => s.addFavoriteColor);
  const isKnown = [...AUTOMOTIVE_COLORS, ...favorites].some(
    (c) => c.hex.toLowerCase() === wire.baseColor.toLowerCase()
  );
  return (
    <div className="color-editor">
      <SwatchGrid
        label="Cor do fio"
        value={wire.baseColor}
        onPick={(hex) =>
          hex && updateWire(wire.id, { baseColor: hex, baseColorName: colorName(hex, favorites) })
        }
      />
      <SwatchGrid
        label="Listra"
        value={wire.stripeColor}
        allowNone
        onPick={(hex) =>
          updateWire(wire.id, {
            stripeColor: hex,
            stripeColorName: hex && colorName(hex, favorites),
          })
        }
      />
      {!isKnown && (
        <button
          type="button"
          className="btn small"
          onClick={() => addFavorite({ name: `Cor ${wire.baseColor.toUpperCase()}`, hex: wire.baseColor })}
        >
          <Star size={13} /> Guardar a cor nas favoritas
        </button>
      )}
    </div>
  );
};

/** A mesma escolha dentro de uma tabela, em uma janelinha. */
export const WireColorButton: React.FC<{ wire: Wire }> = ({ wire }) => {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ left: 0, top: 0 });
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open || !button.current || !panel.current) return;
    const rect = button.current.getBoundingClientRect();
    const { offsetHeight, offsetWidth } = panel.current;
    const below = rect.bottom + 6 + offsetHeight < window.innerHeight;
    setPosition({
      left: Math.max(8, Math.min(rect.left, window.innerWidth - offsetWidth - 8)),
      top: below ? rect.bottom + 6 : Math.max(8, rect.top - offsetHeight - 6),
    });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!panel.current?.contains(target) && !button.current?.contains(target)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', outside);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', outside);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        className="swatch-button"
        aria-expanded={open}
        aria-label={`Cor: ${wireColorText(wire)}. Trocar`}
        onClick={() => setOpen((o) => !o)}
      >
        <WireSwatch wire={wire} />
        <span>{wireColorText(wire)}</span>
      </button>
      {open &&
        createPortal(
          <div ref={panel} className="popover" style={position}>
            <WireColorEditor wire={wire} />
          </div>,
          document.body
        )}
    </>
  );
};
