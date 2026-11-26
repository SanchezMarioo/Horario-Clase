'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth, UserButton } from '@clerk/nextjs';
import { ShieldCheck, LogIn, ClipboardList, Plus } from 'lucide-react';

interface HeaderProps {
  isAdmin?: boolean;
  isLoading?: boolean;
  totalAbsenceHours?: number;
  onOpenMyAbsences?: () => void;
  onOpenAddAbsence?: () => void;
}

export default function Header({
  isAdmin = false,
  isLoading = false,
  totalAbsenceHours = 0,
  onOpenMyAbsences,
  onOpenAddAbsence,
}: HeaderProps) {
  const { isSignedIn, isLoaded } = useAuth();

  return (
    <header className="w-full max-w-[1480px] mb-2.5 bg-[var(--bg-panel)] border border-[var(--rule-medium)] border-t-2 border-t-[var(--sig-active)] rounded-[4px] px-4 py-2.5 sm:px-5 sm:py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
      <div className="flex flex-col gap-1">
        <div className="inline-flex flex-wrap items-center gap-2 text-[10.5px] font-mono-tabular tracking-[0.08em] uppercase text-[var(--ink-secondary)]">
          <span className="w-2 h-2 rounded-full bg-[var(--sig-active)] shadow-[0_0_0_3px_rgba(52,211,153,0.18)]" />
          <span className="text-[var(--sig-active)] font-semibold">CURSO ACADÉMICO · DM2A</span>
          <span className="text-[var(--ink-muted)]">/</span>
          <span>2º DAM</span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="font-display text-xl sm:text-[1.5rem] font-bold tracking-[-0.025em] leading-none text-[var(--ink-primary)]">
            Horario y Límite de Faltas
          </h1>
          <span className="font-mono-tabular text-[10px] tracking-[0.05em] px-2 py-0.5 rounded-[2px] bg-[var(--bg-inset)] border border-[var(--rule-medium)] text-[var(--ink-secondary)]">
            REGLA 12% · PÉRDIDA EV. CONTINUA
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {onOpenMyAbsences && (
          <button
            type="button"
            onClick={onOpenMyAbsences}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-[4px] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--rule-medium)] hover:border-[var(--rule-strong)] text-[var(--ink-primary)] text-xs font-medium transition-colors cursor-pointer"
          >
            <ClipboardList size={14} className="text-[var(--sig-active)]" />
            <span>Mis Faltas</span>
            {isLoaded && isSignedIn && (
              isLoading ? (
                <span className="tech-skeleton w-7 h-4 inline-block" aria-hidden="true" />
              ) : (
                <span className="font-mono-tabular text-[11px] px-1.5 py-0.2 rounded-[2px] bg-[var(--bg-inset)] border border-[var(--rule-hairline)] text-[var(--ink-primary)]">
                  {Number(totalAbsenceHours.toFixed(1))}h
                </span>
              )
            )}
          </button>
        )}

        {onOpenAddAbsence && (
          <button
            type="button"
            onClick={onOpenAddAbsence}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[4px] bg-[var(--sig-active)] hover:bg-[#4adeaa] text-[#05140e] border border-[var(--sig-active)] text-xs font-bold transition-colors cursor-pointer"
          >
            <Plus size={14} strokeWidth={2.5} />
            <span>Registrar Falta</span>
          </button>
        )}

        <div className="h-5 w-px bg-[var(--rule-hairline)] hidden sm:block mx-1" />

        {!isLoaded ? (
          <div className="flex items-center gap-2">
            <span className="tech-skeleton w-24 h-8 inline-block rounded-[4px]" aria-hidden="true" />
            <span className="tech-skeleton w-7 h-7 inline-block rounded-full" aria-hidden="true" />
          </div>
        ) : isSignedIn ? (
          <div className="flex items-center gap-2.5">
            {isAdmin && (
              <Link
                href="/admin"
                prefetch={false}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[4px] bg-[var(--bg-elevated)] border border-[var(--rule-medium)] text-[var(--sig-active)] hover:border-[var(--sig-active)] text-xs font-medium transition-colors"
              >
                <ShieldCheck size={14} />
                <span>Panel Admin</span>
              </Link>
            )}
            <UserButton />
          </div>
        ) : (
          <Link
            href="/sign-in"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[4px] bg-[var(--bg-elevated)] border border-[var(--rule-medium)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--rule-strong)] text-xs font-medium transition-colors"
          >
            <LogIn size={14} />
            <span>Iniciar Sesión</span>
          </Link>
        )}
      </div>
    </header>
  );
}
