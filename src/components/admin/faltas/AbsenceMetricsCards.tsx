'use client';

import React from 'react';
import { Clock, CheckCircle2, AlertTriangle, Percent } from 'lucide-react';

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
      aria-label="Métricas de faltas"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
    >
      <div className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] border-l-2 border-l-[var(--sig-active)] p-4 rounded-[4px] flex items-center justify-between">
        <div>
          <span className="font-mono-tabular text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)] block mb-1">
            Horas Totales Faltas
          </span>
          <span className="font-mono-tabular text-2xl font-bold text-[var(--ink-primary)]">
            {totalHours}h
          </span>
        </div>
        <div className="p-2.5 rounded-[3px] bg-[var(--sig-active-bg)] text-[var(--sig-active)]">
          <Clock size={20} />
        </div>
      </div>

      <div className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] border-l-2 border-l-[var(--sig-ok)] p-4 rounded-[4px] flex items-center justify-between">
        <div>
          <span className="font-mono-tabular text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)] block mb-1">
            Faltas Justificadas
          </span>
          <span className="font-mono-tabular text-2xl font-bold text-[var(--sig-ok)]">
            {justifiedHours}h
          </span>
        </div>
        <div className="p-2.5 rounded-[3px] bg-[var(--sig-ok-bg)] text-[var(--sig-ok)]">
          <CheckCircle2 size={20} />
        </div>
      </div>

      <div className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] border-l-2 border-l-[var(--sig-danger)] p-4 rounded-[4px] flex items-center justify-between">
        <div>
          <span className="font-mono-tabular text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)] block mb-1">
            En Riesgo (&gt;80%)
          </span>
          <span className="font-mono-tabular text-2xl font-bold text-[var(--sig-danger)]">
            {riskCount}
          </span>
        </div>
        <div className="p-2.5 rounded-[3px] bg-[var(--sig-danger-bg)] text-[var(--sig-danger)]">
          <AlertTriangle size={20} />
        </div>
      </div>

      <div className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] border-l-2 border-l-[var(--sig-warn)] p-4 rounded-[4px] flex items-center justify-between">
        <div>
          <span className="font-mono-tabular text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)] block mb-1">
            En Aviso (50–80%)
          </span>
          <span className="font-mono-tabular text-2xl font-bold text-[var(--sig-warn)]">
            {alertCount}
          </span>
        </div>
        <div className="p-2.5 rounded-[3px] bg-[var(--sig-warn-bg)] text-[var(--sig-warn)]">
          <Percent size={20} />
        </div>
      </div>
    </section>
  );
}
