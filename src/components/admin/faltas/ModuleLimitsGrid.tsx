'use client';

import React from 'react';
import { BookOpen } from 'lucide-react';
import { ModuleAbsenceStats } from '@/types/absence';

interface ModuleLimitsGridProps {
  stats: ModuleAbsenceStats[];
}

export default function ModuleLimitsGrid({ stats }: ModuleLimitsGridProps) {
  return (
    <section className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] p-4 sm:p-5 rounded-[4px]">
      <h2 className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-secondary)] mb-3.5 flex items-center gap-2">
        <BookOpen size={15} className="text-[var(--sig-active)]" /> Estado del Límite 12% por Módulo
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {stats.map((modStat) => {
          const isDanger = modStat.status === 'danger';
          const isWarning = modStat.status === 'warning';

          return (
            <div
              key={modStat.subjectId}
              className={`p-3 rounded-[3px] border transition-colors ${
                isDanger
                  ? 'bg-[var(--sig-danger-bg)] border-[rgba(248,113,113,0.4)]'
                  : isWarning
                  ? 'bg-[var(--sig-warn-bg)] border-[rgba(245,158,11,0.38)]'
                  : 'bg-[var(--bg-elevated)] border-[var(--rule-hairline)]'
              }`}
            >
              <div className="flex justify-between items-start gap-2 mb-2">
                <span className="text-xs font-semibold text-[var(--ink-primary)] leading-snug">
                  {modStat.name}
                </span>
                <span
                  className={`font-mono-tabular text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] border shrink-0 ${
                    isDanger
                      ? 'bg-[var(--bg-inset)] text-[var(--sig-danger)] border-[rgba(248,113,113,0.4)]'
                      : isWarning
                      ? 'bg-[var(--bg-inset)] text-[var(--sig-warn)] border-[rgba(245,158,11,0.4)]'
                      : 'bg-[var(--bg-inset)] text-[var(--sig-active)] border-[rgba(52,211,153,0.35)]'
                  }`}
                >
                  {modStat.percentageUsed}%
                </span>
              </div>

              <div className="w-full h-[5px] bg-[var(--bg-inset)] rounded-[1px] overflow-hidden mb-2">
                <div
                  className={`h-full transition-all duration-300 ${
                    isDanger
                      ? 'bg-[var(--sig-danger)]'
                      : isWarning
                      ? 'bg-[var(--sig-warn)]'
                      : 'bg-[var(--sig-active)]'
                  }`}
                  style={{ width: `${Math.min(100, modStat.percentageUsed)}%` }}
                />
              </div>

              <div className="flex justify-between items-center font-mono-tabular text-[11px] text-[var(--ink-secondary)]">
                <span>
                  <strong className="text-[var(--ink-primary)]">{modStat.totalAbsenceHours}h</strong> /{' '}
                  {modStat.maxAllowedHours}h máx
                </span>
                <span
                  className={
                    modStat.remainingHours <= 2
                      ? 'text-[var(--sig-danger)] font-bold'
                      : 'text-[var(--ink-secondary)]'
                  }
                >
                  Restan {modStat.remainingHours}h
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
