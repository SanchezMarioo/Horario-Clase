'use client';

import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface ModalDialogProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  titleId: string;
  maxWidthClass?: string;
  zIndexClass?: string;
  children: React.ReactNode;
}

export default function ModalDialog({
  isOpen,
  onClose,
  title,
  subtitle,
  titleId,
  maxWidthClass = 'max-w-lg',
  zIndexClass = 'z-[9999]',
  children,
}: ModalDialogProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className={`modal-backdrop-in fixed inset-0 ${zIndexClass} flex items-center justify-center p-3 sm:p-4 bg-[#1a1916]/45 overflow-y-auto`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`modal-panel-in relative w-full ${maxWidthClass} bg-[var(--bg-panel)] border border-[var(--rule-strong)] rounded-[2px] shadow-[0_16px_36px_rgba(26,25,22,0.18)] flex flex-col max-h-[92vh] overflow-hidden my-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[var(--rule-medium)] flex items-start justify-between gap-3 bg-[var(--bg-inset)] shrink-0">
          <div>
            <h2 id={titleId} className="text-lg font-bold text-[var(--ink-primary)]">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">{subtitle}</p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="p-1.5 rounded-[2px] bg-[var(--bg-panel)] border border-[var(--rule-medium)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--rule-strong)] transition-colors shrink-0 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {children}
      </div>
    </div>,
    document.body
  );
}
