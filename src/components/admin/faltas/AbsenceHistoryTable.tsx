'use client';

import React from 'react';
import { Calendar, CheckCircle2, Trash2 } from 'lucide-react';
import { AbsenceRecord } from '@/types/absence';
import { SubjectId } from '@/types/schedule';
import { SUBJECT_MODULES } from '@/data/scheduleData';

interface AbsenceHistoryTableProps {
  records: AbsenceRecord[];
  selectedFilter: 'all' | SubjectId;
  onFilterChange: (filter: 'all' | SubjectId) => void;
  selectedStudent?: string;
  onStudentChange?: (student: string) => void;
  studentsList?: { key: string; label: string }[];
  onDeleteAbsence: (id: string, subjectName: string) => void;
  deletingIds: Set<string>;
  isPending: boolean;
  showStudentColumn?: boolean;
}

export default function AbsenceHistoryTable({
  records,
  selectedFilter,
  onFilterChange,
  selectedStudent = 'all',
  onStudentChange,
  studentsList = [],
  onDeleteAbsence,
  deletingIds,
  isPending,
  showStudentColumn = true,
}: AbsenceHistoryTableProps) {
  const filteredRecords = records.filter((r) => {
    const matchesSubject =
      selectedFilter === 'all' || r.subjectId === selectedFilter;
    const studentKey = r.createdBy || r.createdByEmail || 'anonimo';
    const matchesStudent =
      !onStudentChange ||
      selectedStudent === 'all' ||
      studentKey === selectedStudent ||
      r.createdByEmail === selectedStudent;
    return matchesSubject && matchesStudent;
  });

  return (
    <div className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] p-4 sm:p-5 rounded-[4px] flex flex-col justify-between">
      <div>
        <div className="flex flex-wrap justify-between items-center mb-4 gap-2">
          <h2 className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-secondary)] flex items-center gap-2">
            <Calendar size={15} className="text-[var(--sig-active)]" /> Historial de Faltas ({filteredRecords.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            {studentsList.length > 0 && onStudentChange && (
              <select
                value={selectedStudent}
                onChange={(e) => onStudentChange(e.target.value)}
                className="bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[3px] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)]"
              >
                <option value="all">Todos los alumnos</option>
                {studentsList.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            )}

            <select
              value={selectedFilter}
              onChange={(e) => onFilterChange(e.target.value as 'all' | SubjectId)}
              className="bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[3px] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)]"
            >
              <option value="all">Todas las asignaturas</option>
              {SUBJECT_MODULES.map((m) => (
                <option key={m.id} value={m.id}>
                  [{m.code}] {m.shortName}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="py-10 text-center text-[var(--ink-muted)] text-xs flex flex-col items-center gap-2 bg-[var(--bg-inset)] rounded-[3px] border border-[var(--rule-hairline)]">
            <CheckCircle2 size={28} className="text-[var(--sig-active)]" />
            <span>No hay faltas que coincidan con los filtros seleccionados.</span>
          </div>
        ) : (
          <div className="overflow-x-auto border border-[var(--rule-hairline)] rounded-[3px]">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[var(--bg-inset)] border-b border-[var(--rule-medium)] font-mono-tabular text-[10.5px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                  <th className="py-2.5 px-3">Fecha</th>
                  {showStudentColumn && <th className="py-2.5 px-3">Alumno</th>}
                  <th className="py-2.5 px-3">Módulo</th>
                  <th className="py-2.5 px-3 text-center">Horas</th>
                  <th className="py-2.5 px-3 text-center">Estado</th>
                  <th className="py-2.5 px-3">Motivo</th>
                  <th className="py-2.5 px-3 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--rule-hairline)] bg-[var(--bg-elevated)]">
                {filteredRecords.map((r) => {
                  const mod = SUBJECT_MODULES.find((m) => m.id === r.subjectId);
                  const isBeingDeleted = deletingIds.has(r.id);

                  return (
                    <tr key={r.id} className="hover:bg-[var(--bg-hover)] transition-colors">
                      <td className="py-2.5 px-3 font-mono-tabular text-[var(--ink-secondary)] whitespace-nowrap">
                        {r.date}
                      </td>
                      {showStudentColumn && (
                        <td className="py-2.5 px-3 text-[var(--ink-primary)]">
                          <span className="font-semibold block truncate max-w-[140px]">
                            {r.createdByName || 'Estudiante'}
                          </span>
                          <span className="font-mono-tabular text-[10px] text-[var(--ink-muted)] block truncate max-w-[140px]">
                            {r.createdByEmail || ''}
                          </span>
                        </td>
                      )}
                      <td className="py-2.5 px-3 font-semibold text-[var(--ink-primary)]">
                        <span className="font-mono-tabular text-[10px] px-1.5 py-0.5 rounded-[2px] bg-[var(--bg-inset)] border border-[var(--rule-medium)] mr-1.5">
                          {mod?.code || 'MOD'}
                        </span>
                        <span>{mod?.shortName || r.subjectId}</span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono-tabular font-bold text-[var(--ink-primary)]">
                        {r.hours}h
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`font-mono-tabular text-[10px] font-semibold px-2 py-0.5 rounded-[2px] border ${
                            r.justified
                              ? 'bg-[var(--sig-ok-bg)] text-[var(--sig-ok)] border-[rgba(74,222,128,0.35)]'
                              : 'bg-[var(--sig-warn-bg)] text-[var(--sig-warn)] border-[rgba(245,158,11,0.35)]'
                          }`}
                        >
                          {r.justified ? 'Justificada' : 'Injustificada'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[var(--ink-secondary)] max-w-[150px] truncate">
                        {r.notes || '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteAbsence(r.id, mod?.shortName || r.subjectId)}
                          disabled={isPending || isBeingDeleted}
                          title="Eliminar falta"
                          className="p-1.5 rounded-[2px] text-[var(--ink-muted)] hover:text-[var(--sig-danger)] hover:bg-[var(--sig-danger-bg)] transition-colors cursor-pointer disabled:opacity-30"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
