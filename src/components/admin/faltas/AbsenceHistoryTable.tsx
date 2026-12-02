'use client';

import React from 'react';
import { Trash2 } from 'lucide-react';
import { AbsenceRecord } from '@/types/absence';
import { SubjectId } from '@/types/schedule';
import { SUBJECT_MODULES } from '@/data/scheduleData';

interface AbsenceHistoryTableProps {
  records: AbsenceRecord[];
  selectedFilter: 'all' | SubjectId;
  onFilterChange: (filter: 'all' | SubjectId) => void;
  selectedStudent?: string;
  selectedStudentEmail?: string;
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
  selectedStudentEmail,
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
    const normalizedSelected = selectedStudent.trim().toLowerCase();
    const normalizedTargetEmail = selectedStudentEmail?.trim().toLowerCase();
    const recordEmail = r.createdByEmail?.trim().toLowerCase();
    const studentKey = r.createdBy || recordEmail || 'anonimo';
    const matchesStudent =
      !onStudentChange ||
      selectedStudent === 'all' ||
      studentKey === selectedStudent ||
      r.createdBy === selectedStudent ||
      (!r.createdBy &&
        (recordEmail === normalizedSelected ||
          Boolean(normalizedTargetEmail && recordEmail === normalizedTargetEmail)));
    return matchesSubject && matchesStudent;
  });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap justify-between items-center gap-2">
        <h2 className="text-sm font-bold text-[var(--ink-primary)] m-0">
          Historial de faltas{' '}
          <span className="font-mono-tabular text-xs font-medium text-[var(--ink-muted)]">
            ({filteredRecords.length})
          </span>
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          {studentsList.length > 0 && onStudentChange && (
            <select
              aria-label="Filtrar historial por alumno"
              value={selectedStudent}
              onChange={(e) => onStudentChange(e.target.value)}
              className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[2px] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)]"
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
            aria-label="Filtrar historial por asignatura"
            value={selectedFilter}
            onChange={(e) => onFilterChange(e.target.value as 'all' | SubjectId)}
            className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[2px] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)]"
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
        <p className="py-3 border-y border-[var(--rule-hairline)] text-xs text-[var(--ink-muted)] m-0">
          No hay faltas que coincidan con los filtros seleccionados.
        </p>
      ) : (
        <div className="overflow-x-auto bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[2px]">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[var(--bg-inset)] border-b border-[var(--rule-medium)] font-mono-tabular text-xs text-[var(--ink-muted)]">
                <th className="py-2.5 px-3 font-semibold">Fecha</th>
                {showStudentColumn && <th className="py-2.5 px-3 font-semibold">Alumno</th>}
                <th className="py-2.5 px-3 font-semibold">Módulo</th>
                <th className="py-2.5 px-3 text-center font-semibold">Horas</th>
                <th className="py-2.5 px-3 text-center font-semibold">Estado</th>
                <th className="py-2.5 px-3 font-semibold">Motivo</th>
                <th className="py-2.5 px-3 text-right font-semibold">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--rule-hairline)]">
              {filteredRecords.map((r) => {
                const mod = SUBJECT_MODULES.find((m) => m.id === r.subjectId);
                const isBeingDeleted = deletingIds.has(r.id);

                return (
                  <tr key={r.id} className="hover:bg-[var(--bg-elevated)] transition-colors">
                    <td className="py-2.5 px-3 font-mono-tabular text-[var(--ink-secondary)] whitespace-nowrap">
                      {r.date}
                    </td>
                    {showStudentColumn && (
                      <td className="py-2.5 px-3 text-[var(--ink-primary)]">
                        <span className="font-semibold block truncate max-w-[150px]">
                          {r.createdByName || 'Estudiante'}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[var(--ink-muted)] block truncate max-w-[150px]">
                          {r.createdByEmail || ''}
                        </span>
                      </td>
                    )}
                    <td className="py-2.5 px-3 font-semibold text-[var(--ink-primary)]">
                      <span className="font-mono-tabular text-[var(--sig-active)] mr-1.5">
                        {mod?.code || 'MOD'}
                      </span>
                      <span>{mod?.shortName || r.subjectId}</span>
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono-tabular font-bold text-[var(--ink-primary)]">
                      {r.hours}h
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={`font-mono-tabular text-[11px] font-bold ${
                          r.justified ? 'text-[var(--sig-ok)]' : 'text-[var(--sig-warn)]'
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
  );
}
