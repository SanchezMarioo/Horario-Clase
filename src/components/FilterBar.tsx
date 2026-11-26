import React, { memo } from 'react';
import { FilterItem, SubjectId } from '@/types/schedule';
import { ModuleAbsenceStats } from '@/types/absence';

interface FilterBarProps {
  filters: FilterItem[];
  activeFilter: 'all' | SubjectId;
  onSelectCategory: (categoryId: 'all' | SubjectId) => void;
  absenceStats?: Record<SubjectId, ModuleAbsenceStats>;
}

function FilterBarComponent({
  filters,
  activeFilter,
  onSelectCategory,
  absenceStats,
}: FilterBarProps) {
  return (
    <nav
      aria-label="Filtros de asignaturas"
      className="w-full flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[4px]"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-mono-tabular text-[10.5px] tracking-[0.08em] uppercase text-[var(--ink-muted)] mr-1.5">
          MÓDULO:
        </span>
        {filters.map((filter) => {
          const isActive = activeFilter === filter.id;
          const stat =
            filter.id !== 'all' && absenceStats ? absenceStats[filter.id] : undefined;
          const hasSignal = stat && (stat.status === 'warning' || stat.status === 'danger');

          return (
            <button
              key={filter.id}
              type="button"
              onClick={() =>
                onSelectCategory(isActive && filter.id !== 'all' ? 'all' : filter.id)
              }
              className={`
                inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] font-mono-tabular text-[11px] font-medium border transition-colors cursor-pointer
                ${
                  isActive
                    ? 'bg-[var(--sig-active-bg)] border-[var(--sig-active)] text-[var(--sig-active)] font-semibold'
                    : 'bg-[var(--bg-inset)] border-[var(--rule-hairline)] text-[var(--ink-secondary)] hover:border-[var(--rule-strong)] hover:text-[var(--ink-primary)]'
                }
              `}
            >
              {hasSignal && (
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    stat.status === 'danger' ? 'bg-[var(--sig-danger)]' : 'bg-[var(--sig-warn)]'
                  }`}
                  aria-hidden="true"
                />
              )}
              <span>{filter.label}</span>
            </button>
          );
        })}
      </div>

      {activeFilter !== 'all' && (
        <button
          type="button"
          onClick={() => onSelectCategory('all')}
          className="font-mono-tabular text-[11px] text-[var(--sig-active)] hover:text-[var(--ink-primary)] underline underline-offset-4 cursor-pointer"
        >
          Limpiar [Esc]
        </button>
      )}
    </nav>
  );
}

export default memo(FilterBarComponent);
