'use client';

import React from 'react';
import { StudentAbsenceSummary } from '@/types/absence';

interface StudentSummariesTableProps {
  summaries: StudentAbsenceSummary[];
  onSelectStudent: (userId: string) => void;
}

export default function StudentSummariesTable({
  summaries,
  onSelectStudent,
}: StudentSummariesTableProps) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-bold text-[var(--ink-primary)] m-0">
        Alumnos con faltas registradas ({summaries.length})
      </h3>

      {summaries.length === 0 ? (
        <p className="py-3 border-y border-[var(--rule-hairline)] text-xs text-[var(--ink-muted)] m-0">
          No hay faltas registradas en la clase.
        </p>
      ) : (
        <div className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[2px] overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[var(--bg-inset)] border-b border-[var(--rule-medium)] font-mono-tabular text-xs text-[var(--ink-muted)]">
                <th className="py-2.5 px-4 font-semibold">Alumno</th>
                <th className="py-2.5 px-4 font-semibold">Registros</th>
                <th className="py-2.5 px-4 font-semibold">Total</th>
                <th className="py-2.5 px-4 text-right font-semibold">Estado 12%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--rule-hairline)]">
              {summaries.map((s) => (
                <tr
                  key={s.userId}
                  onClick={() => onSelectStudent(s.userId)}
                  className="hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
                >
                  <td className="py-2.5 px-4">
                    <span className="font-semibold text-[var(--ink-primary)] block">
                      {s.userName}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[var(--ink-muted)]">
                      {s.userEmail || 'Sin email'}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 font-mono-tabular text-[var(--ink-secondary)]">
                    {s.totalRecords}
                  </td>
                  <td className="py-2.5 px-4 font-mono-tabular font-bold text-[var(--ink-primary)]">
                    {s.totalHours}h
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono-tabular font-bold">
                    {s.riskCount > 0 ? (
                      <span className="text-[var(--sig-danger)]">{s.riskCount} en riesgo</span>
                    ) : s.alertCount > 0 ? (
                      <span className="text-[var(--sig-warn)]">{s.alertCount} en aviso</span>
                    ) : (
                      <span className="text-[var(--sig-ok)]">Margen cómodo</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
