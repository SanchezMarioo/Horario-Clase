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
      aria-label="Filtrar horario y agenda por módulo"
      className="w-full flex items-start sm:items-center justify-between gap-2 pb-2.5 border-b border-[var(--rule-medium)]"
    >
      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
        <span className="text-xs font-semibold text-[var(--ink-muted)] mr-0.5 shrink-0">
          Filtrar:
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
              aria-pressed={isActive}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] font-mono-tabular text-xs border transition-colors duration-100 cursor-pointer shrink-0 ${
                isActive
                  ? 'bg-[var(--ink-primary)] border-[var(--ink-primary)] text-[var(--bg-panel)] font-semibold'
                  : 'bg-transparent border-[var(--rule-hairline)] text-[var(--ink-secondary)] hover:border-[var(--rule-strong)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-panel)]'
              }`}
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
          className="font-mono-tabular text-xs font-semibold text-[var(--sig-active)] hover:underline cursor-pointer shrink-0"
        >
          Limpiar [Esc]
        </button>
      )}
    </nav>
  );
}

export default memo(FilterBarComponent);
