'use client';

import React from 'react';
import Link from 'next/link';

interface ModalAuthGateProps {
  isLoaded: boolean;
  isLoading?: boolean;
  isSignedIn?: boolean;
  requireAdmin?: boolean;
  isAdmin?: boolean;
  onClose: () => void;
  loadingSkeleton?: React.ReactNode;
  signInTitle?: string;
  signInDescription: string;
  adminTitle?: string;
  adminDescription?: string;
  children: React.ReactNode;
}

export default function ModalAuthGate({
  isLoaded,
  isLoading = false,
  isSignedIn = false,
  requireAdmin = false,
  isAdmin = false,
  onClose,
  loadingSkeleton,
  signInTitle = 'Inicio de sesión requerido',
  signInDescription,
  adminTitle = 'Solo delegados y administradores',
  adminDescription = 'Las fechas del calendario compartido solo pueden crearlas o editarlas los administradores del grupo. Si eres delegado, solicita acceso desde el panel de administración.',
  children,
}: ModalAuthGateProps) {
  if (!isLoaded || isLoading) {
    return (
      loadingSkeleton ?? (
        <div className="p-5 space-y-4" aria-busy="true">
          <span className="tech-skeleton h-9 w-full block" />
          <span className="tech-skeleton h-10 w-full block" />
          <span className="tech-skeleton h-14 w-full block" />
        </div>
      )
    );
  }

  if (!isSignedIn) {
    return (
      <div className="p-6 flex flex-col gap-3">
        <h3 className="text-base font-bold text-[var(--ink-primary)]">{signInTitle}</h3>
        <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
          {signInDescription}
        </p>
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-[2px] text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] bg-[var(--bg-inset)] border border-[var(--rule-medium)] cursor-pointer"
          >
            Cerrar
          </button>
          <a
            href="/sign-in"
            className="px-4 py-2 rounded-[2px] bg-[var(--sig-active)] hover:bg-[var(--sig-active-hover)] text-[var(--sig-active-ink)] text-xs font-bold transition-colors"
          >
            Iniciar sesión
          </a>
        </div>
      </div>
    );
  }

  if (requireAdmin && !isAdmin) {
    return (
      <div className="p-6 flex flex-col gap-3">
        <h3 className="text-base font-bold text-[var(--ink-primary)]">{adminTitle}</h3>
        <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
          {adminDescription}
        </p>
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-[2px] text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] bg-[var(--bg-inset)] border border-[var(--rule-medium)] cursor-pointer"
          >
            Cerrar
          </button>
          <Link
            href="/admin"
            className="px-4 py-2 rounded-[2px] bg-[var(--sig-active)] hover:bg-[var(--sig-active-hover)] text-[var(--sig-active-ink)] text-xs font-bold transition-colors"
          >
            Ir a Admin
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
