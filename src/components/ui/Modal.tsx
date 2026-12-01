import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'sm:max-w-lg',
  children,
}: ModalProps) {
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (open) {
      setRendered(true);
      setClosing(false);
    } else if (rendered) {
      setClosing(true);
      const t = window.setTimeout(() => {
        setRendered(false);
        setClosing(false);
      }, 190);
      return () => window.clearTimeout(t);
    }
  }, [open, rendered]);

  useEffect(() => {
    if (!rendered) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [rendered, onClose]);

  if (!rendered || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className={`fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4 ${
        closing ? 'animate-fade-out pointer-events-none' : 'animate-fade-in'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[8px]"
        onClick={onClose}
      />

      {/* Sheet (mobile) / Dialog (desktop) */}
      <div
        className={`relative z-10 w-full ${maxWidthClass} surface-elevated rounded-t-[28px] sm:rounded-[28px] shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden ${
          closing
            ? 'animate-sheet-down-out sm:animate-slide-down-out'
            : 'animate-sheet-up sm:animate-slide-up'
        }`}
      >
        {/* Pega visual mobile (visível em Modo Claro e Escuro) */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20" />
        </div>

        {/* Cabeçalho */}
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 pt-3 sm:pt-5 pb-3 border-b border-black/[0.06] dark:border-white/[0.08]">
          <div className="min-w-0">
            <h2 className="font-display text-[19px] font-bold tracking-[-0.02em] text-[#1D1D1F] truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[13px] text-[#6E6E73] mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="shrink-0 w-8 h-8 rounded-full surface-tile text-[#6E6E73] hover:text-[#1D1D1F] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Corpo com scroll */}
        <div className="overflow-y-auto px-5 sm:px-6 py-4 sm:py-5">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}
