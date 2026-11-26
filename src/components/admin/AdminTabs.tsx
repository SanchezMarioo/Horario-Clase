'use client';

import React from 'react';
import { Table2, Calendar, ShieldCheck } from 'lucide-react';

export type AdminSection = 'faltas' | 'calendario' | 'admins';

interface AdminTabsProps {
  activeSection: AdminSection;
  onSectionChange: (section: AdminSection) => void;
  eventCount: number;
  adminCount: number;
  pendingRequestCount: number;
}

export default function AdminTabs({
  activeSection,
  onSectionChange,
  eventCount,
  adminCount,
  pendingRequestCount,
}: AdminTabsProps) {
  return (
    <nav
      aria-label="Secciones del Panel de Administración"
      className="inline-flex flex-wrap items-center gap-1 p-1 rounded-[4px] bg-[var(--bg-panel)] border border-[var(--rule-medium)] w-fit"
    >
      <button
        type="button"
        onClick={() => onSectionChange('faltas')}
        className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-[2px] text-xs font-semibold transition-colors cursor-pointer ${
          activeSection === 'faltas'
            ? 'bg-[var(--sig-active-bg)] text-[var(--sig-active)] border border-[rgba(52,211,153,0.45)]'
            : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-transparent'
        }`}
      >
        <Table2 size={14} /> Control de Faltas (12%)
      </button>

      <button
        type="button"
        onClick={() => onSectionChange('calendario')}
        className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-[2px] text-xs font-semibold transition-colors cursor-pointer ${
          activeSection === 'calendario'
            ? 'bg-[var(--sig-active-bg)] text-[var(--sig-active)] border border-[rgba(52,211,153,0.45)]'
            : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-transparent'
        }`}
      >
        <Calendar size={14} /> Gestión del Calendario
        <span className="font-mono-tabular text-[10px] px-1.5 py-0.2 rounded-[2px] bg-[var(--bg-inset)] border border-[var(--rule-hairline)] text-[var(--ink-primary)]">
          {eventCount}
        </span>
      </button>

      <button
        type="button"
        onClick={() => onSectionChange('admins')}
        className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-[2px] text-xs font-semibold transition-colors cursor-pointer ${
          activeSection === 'admins'
            ? 'bg-[var(--sig-active-bg)] text-[var(--sig-active)] border border-[rgba(52,211,153,0.45)]'
            : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-transparent'
        }`}
      >
        <ShieldCheck size={14} /> Administradores
        {pendingRequestCount > 0 && (
          <span className="font-mono-tabular text-[10px] px-1.5 py-0.2 rounded-[2px] bg-[var(--sig-warn)] text-[#05140e] font-bold">
            {pendingRequestCount}
          </span>
        )}
        <span className="font-mono-tabular text-[10px] px-1.5 py-0.2 rounded-[2px] bg-[var(--bg-inset)] border border-[var(--rule-hairline)] text-[var(--ink-primary)]">
          {adminCount}
        </span>
      </button>
    </nav>
  );
}
