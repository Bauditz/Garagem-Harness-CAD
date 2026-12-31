import React, { useState } from 'react';
import { decimal } from '../../format';

interface NumberFieldProps {
  value: number | null;
  onChange: (value: number) => void;
  /** Chamado quando a pessoa apaga o campo. Sem ele, o campo volta ao valor anterior. */
  onClear?: () => void;
  min?: number;
  max?: number;
  className?: string;
  placeholder?: string;
  'aria-label'?: string;
}

/**
 * Campo numérico que deixa digitar em paz: só grava valores válidos e nunca troca
 * o texto no meio da digitação. Aceita vírgula ou ponto.
 */
export const NumberField: React.FC<NumberFieldProps> = ({
  value,
  onChange,
  onClear,
  min = 0,
  max = Infinity,
  className = '',
  ...rest
}) => {
  const [draft, setDraft] = useState<string | null>(null);
  const parsed = draft === null || draft.trim() === '' ? NaN : Number(draft.replace(',', '.'));
  const valid = Number.isFinite(parsed) && parsed >= min && parsed <= max;
  const showError = draft !== null && draft !== '' && !valid;

  return (
    <input
      {...rest}
      type="text"
      inputMode="decimal"
      className={`num ${className}`}
      aria-invalid={showError}
      title={showError ? `Use um número ${max === Infinity ? `a partir de ${decimal(min, 2)}` : `de ${decimal(min, 2)} a ${decimal(max, 2)}`}` : undefined}
      value={draft ?? (value === null ? '' : String(value).replace('.', ','))}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        const text = e.target.value;
        setDraft(text);
        if (text.trim() === '') {
          onClear?.();
          return;
        }
        const next = Number(text.replace(',', '.'));
        if (Number.isFinite(next) && next >= min && next <= max) onChange(next);
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  );
};

interface NameFieldProps {
  value: string;
  onChange: (value: string) => void;
  className?: string;
  'aria-label'?: string;
  id?: string;
}

/** Texto que não pode ficar vazio: apagar tudo e sair devolve o valor anterior. */
export const NameField: React.FC<NameFieldProps> = ({ value, onChange, ...rest }) => {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      {...rest}
      type="text"
      value={draft ?? value}
      onChange={(e) => {
        setDraft(e.target.value);
        if (e.target.value.trim()) onChange(e.target.value);
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  );
};
