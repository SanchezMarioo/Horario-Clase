'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import UserAccountMenu from '@/components/UserAccountMenu';

interface AdminHeaderProps {
  userEmail?: string;
  isSuperAdmin?: boolean;
}

export default function AdminHeader({ userEmail, isSuperAdmin = false }: AdminHeaderProps) {
  return (
    <header className="w-full pb-3 border-b-2 border-[var(--ink-primary)] flex flex-wrap justify-between items-end gap-4">
      <div className="flex flex-wrap items-center gap-3.5">
        <Link
          href="/"
          prefetch={false}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] bg-[var(--bg-panel)] hover:bg-[var(--bg-elevated)] border border-[var(--rule-medium)] hover:border-[var(--rule-strong)] px-3 py-1.5 rounded-[2px] transition-colors duration-100"
        >
          <ArrowLeft size={14} />
          Volver al horario
        </Link>
        <div>
          <h1 className="text-xl font-bold text-[var(--ink-primary)] tracking-[-0.02em]">
            Panel de administración DM2A
          </h1>
          <p className="text-xs text-[var(--ink-muted)]">
            Control de faltas del grupo y calendario compartido
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 px-3 py-1.5 border border-[var(--rule-medium)] bg-[var(--bg-panel)] rounded-[2px]">
        <div className="text-right">
          <span className="font-mono-tabular text-[11px] block text-[var(--ink-muted)]">
            {isSuperAdmin ? (
              <span className="text-[var(--sig-event)] font-bold">Superadministrador</span>
            ) : (
              'Administrador'
            )}
          </span>
          <span className="font-mono-tabular text-xs font-semibold text-[var(--ink-primary)]">
            {userEmail || 'Administrador'}
          </span>
        </div>
        <UserAccountMenu isAdmin={true} />
      </div>
    </header>
  );
}
