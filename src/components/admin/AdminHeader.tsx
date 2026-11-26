'use client';

import React from 'react';
import Link from 'next/link';
import { UserButton } from '@clerk/nextjs';
import { ShieldCheck, ArrowLeft, Star } from 'lucide-react';

interface AdminHeaderProps {
  userEmail?: string;
  isSuperAdmin?: boolean;
}

export default function AdminHeader({ userEmail, isSuperAdmin = false }: AdminHeaderProps) {
  return (
    <header className="flex flex-wrap justify-between items-center bg-[var(--bg-panel)] border border-[var(--rule-medium)] border-t-2 border-t-[var(--sig-active)] px-5 py-4 rounded-[4px] gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <Link
          href="/"
          prefetch={false}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--rule-medium)] hover:border-[var(--rule-strong)] px-3.5 py-2 rounded-[3px] transition-colors"
        >
          <ArrowLeft size={15} />
          Volver al Horario
        </Link>
        <div>
          <h1 className="font-display text-lg font-bold text-[var(--ink-primary)] flex items-center gap-2">
            <ShieldCheck className="text-[var(--sig-active)]" size={19} />
            Panel de Administración DM2A
          </h1>
          <p className="text-xs text-[var(--ink-secondary)]">
            Control de faltas de asistencia y gestión del calendario compartido
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 bg-[var(--bg-inset)] border border-[var(--rule-medium)] px-3.5 py-2 rounded-[3px]">
        <div className="text-right">
          <span className="font-mono-tabular text-[10px] uppercase tracking-[0.06em] block text-[var(--ink-muted)]">
            {isSuperAdmin ? (
              <span className="text-[var(--sig-event)] font-semibold inline-flex items-center gap-1 justify-end">
                <Star size={10} /> Superadministrador
              </span>
            ) : (
              'Administrador'
            )}
          </span>
          <span className="font-mono-tabular text-xs font-semibold text-[var(--sig-active)]">
            {userEmail || 'Administrador'}
          </span>
        </div>
        <UserButton />
      </div>
    </header>
  );
}
