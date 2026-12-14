'use client';

import React from 'react';
import { Table2, Calendar, ShieldCheck, Smartphone } from 'lucide-react';

export type AdminSection = 'faltas' | 'calendario' | 'admins' | 'icloud';

interface AdminTabsProps {
  activeSection: AdminSection;
  onSectionChange: (section: AdminSection) => void;
  eventCount: number;
  adminCount: number;
  pendingRequestCount: number;
  icloudPendingCount?: number;
  isSuperAdmin?: boolean;
}

export default function AdminTabs({
  activeSection,
  onSectionChange,
  eventCount,
  adminCount,
  pendingRequestCount,
  icloudPendingCount = 0,
  isSuperAdmin = false,
}: AdminTabsProps) {
  return (
    <nav
      aria-label="Secciones del panel de administración"
      className="flex flex-wrap items-center gap-5 border-b border-[var(--rule-medium)]"
    >
      <button
        type="button"
        onClick={() => onSectionChange('faltas')}
        className={`inline-flex items-center gap-2 pb-2 text-xs sm:text-[13px] transition-colors duration-100 cursor-pointer border-b-2 -mb-[1px] ${
          activeSection === 'faltas'
            ? 'border-[var(--sig-active)] text-[var(--ink-primary)] font-bold'
            : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)] font-medium'
        }`}
      >
        <Table2 size={14} className={activeSection === 'faltas' ? 'text-[var(--sig-active)]' : ''} />
        <span>Control de faltas (12%)</span>
      </button>

      <button
        type="button"
        onClick={() => onSectionChange('calendario')}
        className={`inline-flex items-center gap-2 pb-2 text-xs sm:text-[13px] transition-colors duration-100 cursor-pointer border-b-2 -mb-[1px] ${
          activeSection === 'calendario'
            ? 'border-[var(--sig-active)] text-[var(--ink-primary)] font-bold'
            : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)] font-medium'
        }`}
      >
        <Calendar size={14} className={activeSection === 'calendario' ? 'text-[var(--sig-active)]' : ''} />
        <span>Gestión del calendario</span>
        <span className="font-mono-tabular text-xs text-[var(--ink-muted)]">
          ({eventCount})
        </span>
      </button>

      {isSuperAdmin && (
        <>
          <button
            type="button"
            onClick={() => onSectionChange('admins')}
            className={`inline-flex items-center gap-2 pb-2 text-xs sm:text-[13px] transition-colors duration-100 cursor-pointer border-b-2 -mb-[1px] ${
              activeSection === 'admins'
                ? 'border-[var(--sig-active)] text-[var(--ink-primary)] font-bold'
                : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)] font-medium'
            }`}
          >
            <ShieldCheck size={14} className={activeSection === 'admins' ? 'text-[var(--sig-active)]' : ''} />
            <span>Administradores</span>
            {pendingRequestCount > 0 && (
              <span className="font-mono-tabular text-[11px] px-1.5 py-0.5 rounded-[2px] bg-[var(--sig-warn)] text-[var(--sig-active-ink)] font-bold">
                {pendingRequestCount}
              </span>
            )}
            <span className="font-mono-tabular text-xs text-[var(--ink-muted)]">
              ({adminCount})
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSectionChange('icloud')}
            className={`inline-flex items-center gap-2 pb-2 text-xs sm:text-[13px] transition-colors duration-100 cursor-pointer border-b-2 -mb-[1px] ${
              activeSection === 'icloud'
                ? 'border-[var(--sig-active)] text-[var(--ink-primary)] font-bold'
                : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)] font-medium'
            }`}
          >
            <Smartphone size={14} className={activeSection === 'icloud' ? 'text-[var(--sig-active)]' : ''} />
            <span>iCloud (iPhone)</span>
            {icloudPendingCount > 0 && (
              <span className="font-mono-tabular text-[11px] px-1.5 py-0.5 rounded-[2px] bg-[var(--sig-warn)] text-[var(--sig-active-ink)] font-bold">
                {icloudPendingCount}
              </span>
            )}
          </button>
        </>
      )}
    </nav>
  );
}
