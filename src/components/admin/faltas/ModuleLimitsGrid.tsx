'use client';

import React from 'react';
import { ModuleAbsenceStats } from '@/types/absence';

interface ModuleLimitsGridProps {
  stats: ModuleAbsenceStats[];
}

export default function ModuleLimitsGrid({ stats }: ModuleLimitsGridProps) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-bold text-[var(--ink-primary)] m-0">
        Estado del límite del 12% por módulo
      </h2>

      <div className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[2px] overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-[var(--bg-inset)] border-b border-[var(--rule-medium)] font-mono-tabular text-xs text-[var(--ink-muted)]">
              <th className="py-2.5 px-4 font-semibold">Módulo</th>
              <th className="py-2.5 px-4 font-semibold">Faltas / Tope</th>
              <th className="py-2.5 px-4 font-semibold w-48">Consumo 12%</th>
              <th className="py-2.5 px-4 text-right font-semibold">Margen</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--rule-hairline)]">
            {stats.map((modStat) => {
              const isDanger = modStat.status === 'danger';
              const isWarning = modStat.status === 'warning';

              return (
                <tr key={modStat.subjectId} className="hover:bg-[var(--bg-elevated)] transition-colors">
                  <td className="py-2.5 px-4 font-medium text-[var(--ink-primary)]">
                    {modStat.name}
                  </td>
                  <td className="py-2.5 px-4 font-mono-tabular text-[var(--ink-secondary)]">
                    <strong className="text-[var(--ink-primary)]">{modStat.totalAbsenceHours}h</strong> /{' '}
                    {modStat.maxAllowedHours}h
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-2.5">
                      <div className="flex-1 h-1.5 bg-[var(--bg-inset)] overflow-hidden">
                        <div
                          className={`h-full ${
                            isDanger
                              ? 'bg-[var(--sig-danger)]'
                              : isWarning
                              ? 'bg-[var(--sig-warn)]'
                              : 'bg-[var(--sig-ok)]'
                          }`}
                          style={{ width: `${Math.min(100, modStat.percentageUsed)}%` }}
                        />
                      </div>
                      <span
                        className={`font-mono-tabular text-xs font-bold w-12 text-right ${
                          isDanger
                            ? 'text-[var(--sig-danger)]'
                            : isWarning
                            ? 'text-[var(--sig-warn)]'
                            : 'text-[var(--ink-secondary)]'
                        }`}
                      >
                        {modStat.percentageUsed}%
                      </span>
                    </div>
                  </td>
                  <td
                    className={`py-2.5 px-4 text-right font-mono-tabular font-bold ${
                      modStat.remainingHours <= 0
                        ? 'text-[var(--sig-danger)]'
                        : modStat.remainingHours <= 2
                        ? 'text-[var(--sig-warn)]'
                        : 'text-[var(--ink-secondary)]'
                    }`}
                  >
                    {modStat.remainingHours <= 0 ? 'Superado' : `Restan ${modStat.remainingHours}h`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
