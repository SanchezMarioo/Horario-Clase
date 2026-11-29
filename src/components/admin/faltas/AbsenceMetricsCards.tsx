'use client';

import React from 'react';

interface AbsenceMetricsCardsProps {
  totalHours: number;
  justifiedHours: number;
  riskCount: number;
  alertCount: number;
}

export default function AbsenceMetricsCards({
  totalHours,
  justifiedHours,
  riskCount,
  alertCount,
}: AbsenceMetricsCardsProps) {
  return (
    <section
      aria-label="Resumen numérico de faltas"
      className="bg-[var(--bg-panel)] border-y border-[var(--rule-medium)] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-[var(--rule-hairline)] overflow-hidden"
    >
      <div className="px-4 py-3.5">
        <span className="text-xs text-[var(--ink-muted)] block mb-1">
          Horas totales de faltas
        </span>
        <span className="font-mono-tabular text-xl font-bold text-[var(--ink-primary)]">
          {totalHours}h
        </span>
      </div>

      <div className="px-4 py-3.5">
        <span className="text-xs text-[var(--ink-muted)] block mb-1">
          Faltas justificadas
        </span>
        <span className="font-mono-tabular text-xl font-bold text-[var(--sig-ok)]">
          {justifiedHours}h
        </span>
      </div>

      <div className="px-4 py-3.5">
        <span className="text-xs text-[var(--ink-muted)] block mb-1">
          En riesgo (&gt;80% del 12%)
        </span>
        <span
          className={`font-mono-tabular text-xl font-bold ${
            riskCount > 0 ? 'text-[var(--sig-danger)]' : 'text-[var(--ink-secondary)]'
          }`}
        >
          {riskCount}
        </span>
      </div>

      <div className="px-4 py-3.5">
        <span className="text-xs text-[var(--ink-muted)] block mb-1">
          En aviso (50–80%)
        </span>
        <span
          className={`font-mono-tabular text-xl font-bold ${
            alertCount > 0 ? 'text-[var(--sig-warn)]' : 'text-[var(--ink-secondary)]'
          }`}
        >
          {alertCount}
        </span>
      </div>
    </section>
  );
}
