'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@clerk/nextjs';
import { ShieldCheck, LogIn, ClipboardList, Plus, Table2, Calendar } from 'lucide-react';
import UserAccountMenu from '@/components/UserAccountMenu';

interface HeaderProps {
  activeTab: 'horario' | 'calendario';
  onTabChange: (tab: 'horario' | 'calendario') => void;
  upcomingCount?: number;
  isAdmin?: boolean;
  isLoading?: boolean;
  authTimedOut?: boolean;
  totalAbsenceHours?: number;
  onOpenMyAbsences?: () => void;
  onOpenAddAbsence?: () => void;
  onPreloadCalendar?: () => void;
  onPreloadMyAbsences?: () => void;
  onPreloadAddAbsence?: () => void;
}

export default function Header({
  activeTab,
  onTabChange,
  upcomingCount = 0,
  isAdmin = false,
  isLoading = false,
  authTimedOut = false,
  totalAbsenceHours = 0,
  onOpenMyAbsences,
  onOpenAddAbsence,
  onPreloadCalendar,
  onPreloadMyAbsences,
  onPreloadAddAbsence,
}: HeaderProps) {
  const { isSignedIn, isLoaded } = useAuth();

  return (
    <header className="w-full max-w-[1440px] mb-3.5 sm:mb-5 border-b border-[var(--rule-strong)] pb-[3px]">
      <div className="pb-3 border-b-2 border-[var(--ink-primary)] flex flex-col xl:flex-row xl:items-end justify-between gap-3">
        <div className="flex flex-col gap-0.5 sm:gap-1">
          <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.025em] leading-tight text-[var(--ink-primary)]">
            Horario y Límite de Faltas
          </h1>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] sm:text-xs font-mono-tabular text-[var(--ink-secondary)]">
            <span className="font-bold text-[var(--ink-primary)] tracking-[0.04em]">
              CURSO ACADÉMICO · DM2A
            </span>
            <span className="text-[var(--ink-muted)]" aria-hidden="true">/</span>
            <span>2º DAM</span>
            <span className="hidden sm:inline text-[var(--ink-muted)]" aria-hidden="true">·</span>
            <span className="hidden sm:inline text-[var(--ink-muted)]">
              Regla 12% pérdida evaluación continua
            </span>
            <span className="sm:hidden text-[var(--ink-muted)]">· 12% ev. continua</span>
          </div>
        </div>

      <div className="flex flex-wrap items-center justify-between xl:justify-end gap-x-5 gap-y-2.5">
        <div
          role="tablist"
          aria-label="Cambiar vista principal"
          className="w-full sm:w-auto flex items-center gap-4 border-b border-[var(--rule-hairline)] sm:border-b-0 pb-1 sm:pb-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'horario'}
            onClick={() => onTabChange('horario')}
            className={`inline-flex items-center gap-1.5 pb-1.5 sm:pb-1 text-xs sm:text-[13px] transition-colors duration-100 cursor-pointer whitespace-nowrap border-b-2 -mb-[1px] ${
              activeTab === 'horario'
                ? 'border-[var(--sig-active)] text-[var(--ink-primary)] font-bold'
                : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)] font-medium'
            }`}
          >
            <Table2 size={14} className={activeTab === 'horario' ? 'text-[var(--sig-active)] shrink-0' : 'shrink-0'} />
            <span>Horario Semanal</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'calendario'}
            onClick={() => onTabChange('calendario')}
            onMouseEnter={onPreloadCalendar}
            onFocus={onPreloadCalendar}
            className={`inline-flex items-center gap-1.5 pb-1.5 sm:pb-1 text-xs sm:text-[13px] transition-colors duration-100 cursor-pointer whitespace-nowrap border-b-2 -mb-[1px] ${
              activeTab === 'calendario'
                ? 'border-[var(--sig-active)] text-[var(--ink-primary)] font-bold'
                : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)] font-medium'
            }`}
          >
            <Calendar size={14} className={activeTab === 'calendario' ? 'text-[var(--sig-active)] shrink-0' : 'shrink-0'} />
            <span>Calendario de Exámenes y Tareas</span>
            {upcomingCount > 0 && (
              <span className="font-mono-tabular text-xs font-bold text-[var(--sig-warn)] shrink-0">
                ({upcomingCount})
              </span>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenMyAbsences && (
            <button
              type="button"
              onClick={onOpenMyAbsences}
              onMouseEnter={onPreloadMyAbsences}
              onFocus={onPreloadMyAbsences}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] bg-[var(--bg-panel)] hover:bg-[var(--bg-elevated)] border border-[var(--rule-medium)] hover:border-[var(--rule-strong)] text-[var(--ink-primary)] text-xs font-semibold transition-colors duration-100 cursor-pointer"
            >
              <ClipboardList size={14} className="text-[var(--ink-secondary)]" />
              <span>Mis Faltas</span>
              {isLoaded && isSignedIn && (
                isLoading ? (
                  <span className="tech-skeleton w-7 h-4 inline-block" aria-hidden="true" />
                ) : (
                  <span className="font-mono-tabular text-xs font-bold text-[var(--sig-active)]">
                    {Number(totalAbsenceHours.toFixed(1))}h
                  </span>
                )
              )}
            </button>
          )}

          {onOpenAddAbsence && (
            <button
              type="button"
              data-primary-action="true"
              onClick={onOpenAddAbsence}
              onMouseEnter={onPreloadAddAbsence}
              onFocus={onPreloadAddAbsence}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[2px] bg-[var(--sig-active)] hover:bg-[var(--sig-active-hover)] text-[var(--sig-active-ink)] border border-[var(--sig-active)] text-xs font-bold transition-colors duration-100 cursor-pointer"
            >
              <Plus size={14} strokeWidth={2.5} />
              <span>Registrar Falta</span>
            </button>
          )}

          {!isLoaded && !authTimedOut ? (
            <div className="flex items-center gap-2 pl-1">
              <span className="tech-skeleton w-24 h-8 inline-block rounded-[2px]" aria-hidden="true" />
            </div>
          ) : isSignedIn ? (
            <div className="flex items-center gap-2 pl-1">
              {isAdmin && (
                <Link
                  href="/admin"
                  prefetch={false}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] bg-[var(--bg-panel)] border border-[var(--rule-medium)] text-[var(--ink-primary)] hover:border-[var(--sig-active)] text-xs font-semibold transition-colors duration-100"
                >
                  <ShieldCheck size={14} className="text-[var(--sig-active)]" />
                  <span>Admin</span>
                </Link>
              )}
              <UserAccountMenu isAdmin={isAdmin} />
            </div>
          ) : (
            <a
              href="/sign-in"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] bg-transparent border border-[var(--rule-medium)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--rule-strong)] text-xs font-medium transition-colors duration-100"
            >
              <LogIn size={14} />
              <span>Iniciar sesión</span>
            </a>
          )}
        </div>
      </div>
      </div>
    </header>
  );
}
