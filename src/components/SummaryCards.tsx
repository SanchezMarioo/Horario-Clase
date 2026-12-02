'use client';

import React, { memo, useMemo } from 'react';
import { SubjectModule, SubjectId } from '@/types/schedule';
import { ModuleAbsenceStats } from '@/types/absence';

interface SummaryCardsProps {
  modules: SubjectModule[];
  activeFilter: 'all' | SubjectId;
  onSelectCategory: (categoryId: 'all' | SubjectId) => void;
  absenceStats?: Record<SubjectId, ModuleAbsenceStats>;
  onOpenMyAbsences?: () => void;
  isSignedIn: boolean;
  isAuthLoaded: boolean;
  isLoading?: boolean;
  authTimedOut?: boolean;
}

function formatHours(val: number, alwaysTwoDecimals = false): string {
  const rounded = Number(val.toFixed(2));
  if (Number.isInteger(rounded)) {
    return String(rounded);
  }
  return (alwaysTwoDecimals ? rounded.toFixed(2) : rounded.toString()).replace('.', ',');
}

function SummaryCardsComponent({
  modules,
  activeFilter,
  onSelectCategory,
  absenceStats,
  onOpenMyAbsences,
  isSignedIn,
  isAuthLoaded,
  isLoading = false,
  authTimedOut = false,
}: SummaryCardsProps) {
  const showGuestFallback = !isAuthLoaded && authTimedOut;

  const { totalPersonalHours, dangerCount, warningCount } = useMemo(() => {
    if (!absenceStats) {
      return { totalPersonalHours: 0, dangerCount: 0, warningCount: 0 };
    }
    let total = 0;
    let danger = 0;
    let warning = 0;
    for (const stat of Object.values(absenceStats)) {
      total += stat.totalAbsenceHours;
      if (stat.status === 'danger') danger += 1;
      else if (stat.status === 'warning') warning += 1;
    }
    return {
      totalPersonalHours: total,
      dangerCount: danger,
      warningCount: warning,
    };
  }, [absenceStats]);

  return (
    <aside aria-label="Control de faltas por módulo" className="w-full flex flex-col">
      <div className="pb-2.5 border-b border-[var(--ink-primary)] flex items-baseline justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-[var(--ink-primary)] tracking-[-0.01em]">
            Control del 12% por módulo
          </h2>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5">
            {!isAuthLoaded && !showGuestFallback ? (
              'Comprobando sesión...'
            ) : isLoading ? (
              'Cargando tus faltas del 12%...'
            ) : isSignedIn ? (
              totalPersonalHours > 0 ? (
                <>
                  Acumulado:{' '}
                  <strong className="font-mono-tabular text-[var(--ink-primary)]">
                    {formatHours(totalPersonalHours)}h
                  </strong>
                  {dangerCount > 0 && (
                    <span className="text-[var(--sig-danger)] font-semibold">
                      {' '}
                      · {dangerCount} en límite
                    </span>
                  )}
                  {warningCount > 0 && (
                    <span className="text-[var(--sig-warn)] font-semibold">
                      {' '}
                      · {warningCount} en aviso
                    </span>
                  )}
                </>
              ) : (
                '0h acumuladas · margen completo en todos los módulos'
              )
            ) : (
              <>
                Cifras del currículo ·{' '}
                <a
                  href="/sign-in"
                  className="text-[var(--sig-active)] hover:underline font-semibold"
                >
                  Inicia sesión
                </a>{' '}
                para guardar faltas
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {activeFilter !== 'all' && (
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className="font-mono-tabular text-xs font-semibold text-[var(--sig-active)] hover:underline cursor-pointer"
            >
              Ver todos
            </button>
          )}
          {onOpenMyAbsences && isSignedIn && !isLoading && (
            <button
              type="button"
              onClick={onOpenMyAbsences}
              className="text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] underline cursor-pointer"
            >
              Historial
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div
          className="divide-y divide-[var(--rule-hairline)] border-b border-[var(--rule-hairline)]"
          aria-busy="true"
          aria-label="Cargando resumen de faltas"
        >
          {modules.map((mod) => (
            <div key={mod.id} className="py-2.5 px-2.5 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-3">
                <span className="tech-skeleton h-4 w-44 block" />
                <span className="tech-skeleton h-4 w-16 block" />
              </div>
              <div className="flex items-center justify-end">
                <span className="tech-skeleton h-3 w-24 block" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <ul className="divide-y divide-[var(--rule-hairline)] m-0 p-0 list-none border-b border-[var(--rule-hairline)]">
          {modules.map((mod) => {
            const isSelected = activeFilter === mod.id;
            const isDimmed = activeFilter !== 'all' && !isSelected;
            const stat = absenceStats ? absenceStats[mod.id] : undefined;
            const used = stat ? stat.totalAbsenceHours : 0;
            const pct = stat ? Math.min(100, stat.percentageUsed) : 0;
            const status = stat ? stat.status : 'safe';
            const maxNumeric = stat ? stat.maxAllowedHours : 0;

            const fillColor =
              status === 'danger'
                ? 'bg-[var(--sig-danger)]'
                : status === 'warning'
                ? 'bg-[var(--sig-warn)]'
                : 'bg-[var(--sig-ok)]';

            const marginColor =
              status === 'danger'
                ? 'text-[var(--sig-danger)]'
                : status === 'warning'
                ? 'text-[var(--sig-warn)]'
                : used > 0
                ? 'text-[var(--sig-ok)]'
                : 'text-[var(--ink-secondary)]';

            const rightLabel = !stat
              ? `Tope ${mod.tableBadge.replace('Máx ', '')}`
              : stat.isLimitExceeded
              ? 'LÍMITE SUPERADO'
              : used === 0
              ? `0 / ${formatHours(maxNumeric, true)}h`
              : `Quedan ${formatHours(stat.remainingHours, true)}h`;

            return (
              <li key={mod.id}>
                <button
                  type="button"
                  onClick={() => onSelectCategory(isSelected ? 'all' : mod.id)}
                  aria-pressed={isSelected}
                  className={`w-full text-left py-2.5 px-2.5 flex flex-col gap-1 transition-colors duration-100 cursor-pointer select-none ${
                    isSelected
                      ? 'bg-[var(--sig-active-bg)]'
                      : 'hover:bg-[var(--bg-elevated)]'
                  } ${isDimmed ? 'opacity-45 hover:opacity-80' : 'opacity-100'}`}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="flex items-baseline gap-2 min-w-0">
                      {isSelected && (
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-[var(--sig-active)] self-center shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={`font-mono-tabular text-xs font-bold shrink-0 ${
                          isSelected ? 'text-[var(--sig-active)]' : 'text-[var(--ink-primary)]'
                        }`}
                      >
                        {mod.code}
                      </span>
                      <span className="text-[13.5px] font-medium text-[var(--ink-primary)] truncate">
                        {mod.name}
                      </span>
                    </div>

                    <span
                      className={`font-mono-tabular text-xs font-bold shrink-0 ${
                        isSelected ? 'text-[var(--sig-active)]' : marginColor
                      }`}
                    >
                      {rightLabel}
                    </span>
                  </div>

                  {used > 0 ? (
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex-1 h-[3px] bg-[var(--rule-hairline)] overflow-hidden">
                        <div
                          className={`h-full transition-all duration-150 ${fillColor}`}
                          style={{ width: `${Math.max(pct, 4)}%` }}
                        />
                      </div>
                      <span className="font-mono-tabular text-[11.5px] text-[var(--ink-muted)] shrink-0">
                        {mod.weeklyHours} · {mod.totalHours}
                        {stat ? ` · ${formatHours(used)}/${formatHours(maxNumeric, true)}h` : ''}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-end">
                      <span className="font-mono-tabular text-[11.5px] text-[var(--ink-muted)]">
                        {mod.weeklyHours} · {mod.totalHours}
                      </span>
                    </div>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}

export default memo(SummaryCardsComponent);
