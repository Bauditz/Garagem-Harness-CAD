import React, { useEffect, useState } from 'react';

interface ConfirmButtonProps {
  onConfirm: () => void;
  /** Texto do segundo toque, dizendo o que vai acontecer. */
  question: string;
  className?: string;
  children: React.ReactNode;
  'aria-label'?: string;
}

/** Para o que o Desfazer não recupera: o primeiro toque pergunta, o segundo faz. */
export const ConfirmButton: React.FC<ConfirmButtonProps> = ({
  onConfirm,
  question,
  className = 'btn',
  children,
  ...rest
}) => {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return;
    const timer = setTimeout(() => setAsking(false), 5000);
    return () => clearTimeout(timer);
  }, [asking]);

  return (
    <button
      {...(asking ? {} : rest)}
      className={asking ? 'btn danger solid' : className}
      onBlur={() => setAsking(false)}
      onClick={(e) => {
        e.stopPropagation();
        if (asking) onConfirm();
        setAsking(!asking);
      }}
    >
      {asking ? question : children}
    </button>
  );
};
