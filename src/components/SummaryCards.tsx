'use client';

import React, { memo } from 'react';
import { SubjectModule, SubjectId } from '@/types/schedule';
import { ModuleAbsenceStats } from '@/types/absence';
import { useAuth } from '@clerk/nextjs';

interface SummaryCardsProps {
  modules: SubjectModule[];
  activeFilter: 'all' | SubjectId;
  onSelectCategory: (categoryId: 'all' | SubjectId) => void;
  absenceStats?: Record<SubjectId, ModuleAbsenceStats>;
  onOpenMyAbsences?: () => void;
  isLoading?: boolean;
}

function SummaryCardsComponent({
  modules,
  activeFilter,
  onSelectCategory,
  absenceStats,
  onOpenMyAbsences,
  isLoading = false,
}: SummaryCardsProps) {
  const { isSignedIn } = useAuth();

  const statsList = absenceStats ? Object.values(absenceStats) : [];
  const totalPersonalHours = statsList.reduce((sum, s) => sum + s.totalAbsenceHours, 0);
  const dangerCount = statsList.filter((s) => s.status === 'danger').length;
  const warningCount = statsList.filter((s) => s.status === 'warning').length;

  const tightestStat =
    statsList.length > 0
      ? [...statsList].sort((a, b) => b.percentageUsed - a.percentageUsed)[0]
      : undefined;

  return (
    <aside
      aria-label="Control de faltas por módulo"
      className="w-full bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[4px] flex flex-col overflow-hidden"
    >
      <div className="px-4 py-2.5 border-b border-[var(--rule-hairline)] flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-semibold tracking-[-0.01em] text-[var(--ink-primary)]">
            Control del 12% por Módulo
          </h2>
          <p className="text-[11.5px] text-[var(--ink-muted)] mt-0.5">
            {isSignedIn
              ? 'Clic en cualquier módulo para aislar en el horario'
              : 'Inicia sesión para seguir tu margen real'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {onOpenMyAbsences && (
            <button
              type="button"
              onClick={onOpenMyAbsences}
              className="font-mono-tabular text-[11px] text-[var(--ink-secondary)] hover:text-[var(--sig-active)] underline underline-offset-4 cursor-pointer"
            >
              Ver historial
            </button>
          )}
          {activeFilter !== 'all' && (
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className="font-mono-tabular text-[11px] text-[var(--sig-active)] hover:text-[var(--ink-primary)] underline underline-offset-4 cursor-pointer"
            >
              Ver todos
            </button>
          )}
        </div>
      </div>

      {/* Tira de telemetría global */}
      {isLoading ? (
        <>
          <div className="bg-[var(--bg-inset)] border-b border-[var(--rule-medium)] px-4 py-2.5 flex flex-col gap-2">
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="pl-2.5 border-l-2 border-l-[var(--rule-medium)] flex flex-col gap-1.5 py-0.5">
                  <span className="tech-skeleton h-2.5 w-12 block" />
                  <span className="tech-skeleton h-4 w-14 block" />
                </div>
              ))}
            </div>
            <div className="tech-skeleton h-7 w-full" />
          </div>

          <div className="p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2 bg-[var(--bg-panel)]" aria-busy="true">
            {modules.map((mod) => (
              <div
                key={mod.id}
                className="p-2 rounded-[3px] border border-[var(--rule-hairline)] bg-[var(--bg-elevated)] flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="tech-skeleton h-4 w-11 block" />
                  <span className="tech-skeleton h-3 w-16 block" />
                </div>
                <span className="tech-skeleton h-4 w-4/5 block my-0.5" />
                <div className="flex flex-col gap-1.5">
                  <span className="tech-skeleton h-1 w-full block" />
                  <span className="tech-skeleton h-3 w-20 block" />
                </div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="bg-[var(--bg-inset)] border-b border-[var(--rule-medium)] px-4 py-2.5 flex flex-col gap-2">
        <div className="grid grid-cols-3 gap-2">
          <div
            className={`pl-2.5 border-l-2 ${
              dangerCount > 0 ? 'border-l-[var(--sig-danger)]' : 'border-l-[var(--rule-medium)]'
            }`}
          >
            <span className="block font-mono-tabular text-[10px] tracking-[0.06em] uppercase text-[var(--ink-muted)]">
              Riesgo
            </span>
            <span
              className={`font-mono-tabular text-sm font-bold ${
                dangerCount > 0 ? 'text-[var(--sig-danger)]' : 'text-[var(--ink-primary)]'
              }`}
            >
              {dangerCount} mód.
            </span>
          </div>

          <div
            className={`pl-2.5 border-l-2 ${
              warningCount > 0 ? 'border-l-[var(--sig-warn)]' : 'border-l-[var(--rule-medium)]'
            }`}
          >
            <span className="block font-mono-tabular text-[10px] tracking-[0.06em] uppercase text-[var(--ink-muted)]">
              Aviso
            </span>
            <span
              className={`font-mono-tabular text-sm font-bold ${
                warningCount > 0 ? 'text-[var(--sig-warn)]' : 'text-[var(--ink-primary)]'
              }`}
            >
              {warningCount} mód.
            </span>
          </div>

          <div className="pl-2.5 border-l-2 border-l-[var(--sig-active)]">
            <span className="block font-mono-tabular text-[10px] tracking-[0.06em] uppercase text-[var(--ink-muted)]">
              Acumulado
            </span>
            <span className="font-mono-tabular text-sm font-bold text-[var(--sig-active)]">
              {Number(totalPersonalHours.toFixed(1))}h
            </span>
          </div>
        </div>

        {tightestStat && tightestStat.totalAbsenceHours > 0 && (
          <div
            className={`px-2.5 py-1.5 rounded-[2px] border text-[11.5px] flex items-center justify-between gap-2 ${
              tightestStat.status === 'danger'
                ? 'bg-[var(--sig-danger-bg)] border-[rgba(248,113,113,0.4)] text-[#fecaca]'
                : tightestStat.status === 'warning'
                ? 'bg-[var(--sig-warn-bg)] border-[rgba(245,158,11,0.38)] text-[#fde68a]'
                : 'bg-[var(--bg-elevated)] border-[var(--rule-hairline)] text-[var(--ink-secondary)]'
            }`}
          >
            <span className="truncate">
              Mayor consumo: <strong>{tightestStat.shortName}</strong>
            </span>
            <span className="font-mono-tabular font-semibold shrink-0">
              {tightestStat.remainingHours <= 0
                ? 'SUPERADO'
                : `${Number(tightestStat.remainingHours.toFixed(1))}h margen`}
            </span>
          </div>
        )}
      </div>

      {/* Cuadrícula compacta de 2 columnas para equilibrar altura con el horario */}
      <div
        className="p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2 bg-[var(--bg-panel)]"
        role="list"
      >
        {modules.map((mod) => {
          const isSelected = activeFilter === mod.id;
          const isDimmed = activeFilter !== 'all' && !isSelected;
          const stat = absenceStats ? absenceStats[mod.id] : undefined;
          const used = stat ? stat.totalAbsenceHours : 0;
          const pct = stat ? Math.min(100, stat.percentageUsed) : 0;
          const status = stat ? stat.status : 'safe';

          const statusFill =
            status === 'danger'
              ? 'bg-[var(--sig-danger)]'
              : status === 'warning'
              ? 'bg-[var(--sig-warn)]'
              : 'bg-[var(--sig-active)]';

          const marginText = !stat
            ? `Máx ${mod.tableBadge.replace('Máx ', '')}`
            : stat.remainingHours <= 0
            ? 'SUPERADO'
            : used === 0
            ? `0/${stat.maxAllowedHours}h · libre`
            : `${used}/${stat.maxAllowedHours}h · ${Number(stat.remainingHours.toFixed(1))}h`;

          return (
            <button
              key={mod.id}
              type="button"
              role="listitem"
              onClick={() => onSelectCategory(isSelected ? 'all' : mod.id)}
              className={`
                text-left p-2 rounded-[3px] border flex flex-col justify-between gap-1.5 transition-colors cursor-pointer select-none
                ${
                  isSelected
                    ? 'bg-[var(--sig-active-bg)] border-[var(--sig-active)]'
                    : 'bg-[var(--bg-elevated)] border-[var(--rule-hairline)] hover:border-[var(--rule-strong)] hover:bg-[var(--bg-hover)]'
                }
                ${isDimmed ? 'opacity-40' : 'opacity-100'}
              `}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span
                  className={`font-mono-tabular text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] border ${
                    isSelected
                      ? 'bg-[var(--bg-inset)] border-[var(--sig-active)] text-[var(--sig-active)]'
                      : 'bg-[var(--bg-inset)] border-[var(--rule-medium)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {mod.code}
                </span>
                <span className="font-mono-tabular text-[10px] text-[var(--ink-muted)]">
                  {mod.totalHours} · {mod.weeklyHours}
                </span>
              </div>

              <div className="text-[12.5px] font-semibold text-[var(--ink-primary)] leading-snug line-clamp-2 min-h-[2.1em]">
                {mod.name}
              </div>

              <div className="flex flex-col gap-1">
                <div className="h-[4px] bg-[var(--bg-inset)] rounded-[1px] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${statusFill}`}
                    style={{ width: `${used > 0 ? Math.max(pct, 4) : 0}%` }}
                  />
                </div>

                <span
                  className={`font-mono-tabular text-[10.5px] font-semibold ${
                    status === 'danger'
                      ? 'text-[var(--sig-danger)]'
                      : status === 'warning'
                      ? 'text-[var(--sig-warn)]'
                      : 'text-[var(--ink-secondary)]'
                  }`}
                >
                  {marginText}
                </span>
              </div>
            </button>
          );
        })}
      </div>
        </>
      )}
    </aside>
  );
}

export default memo(SummaryCardsComponent);
