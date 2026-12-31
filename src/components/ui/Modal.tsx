import { X } from 'lucide-react';
import React, { useEffect, useRef } from 'react';

interface ModalProps {
  title: string;
  wide?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({ title, wide, onClose, children }) => {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    // O <dialog> nativo já prende o foco e fecha com Esc.
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={`modal ${wide ? 'wide' : ''}`}
      aria-label={title}
      onClose={onClose}
      onPointerDown={(e) => e.target === dialog.current && dialog.current?.close()}
    >
      <div className="modal-body">
        <header className="modal-header">
          <h2>{title}</h2>
          <button className="btn icon" onClick={() => dialog.current?.close()} aria-label="Fechar">
            <X size={18} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
};
