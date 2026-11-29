'use client';

import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { SubjectId } from '@/types/schedule';
import { SUBJECT_MODULES } from '@/data/scheduleData';
import DatePicker from '@/components/ui/DatePicker';

interface AddAbsenceFormProps {
  onAddAbsence: (data: {
    subjectId: SubjectId;
    date: string;
    hours: number;
    justified: boolean;
    notes?: string;
    targetUser?: {
      userId?: string;
      userName?: string;
      userEmail?: string;
    };
  }) => Promise<boolean>;
  isPending: boolean;
  studentsList?: { key: string; userId?: string; userName: string; userEmail: string }[];
  currentStudentKey?: string;
}

export default function AddAbsenceForm({
  onAddAbsence,
  isPending,
  studentsList = [],
  currentStudentKey,
}: AddAbsenceFormProps) {
  const getTodayStr = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const [subjectId, setSubjectId] = useState<SubjectId>('sub-multimedia');
  const [date, setDate] = useState<string>(getTodayStr());
  const [hours, setHours] = useState<number>(1);
  const [justified, setJustified] = useState<boolean>(false);
  const [notes, setNotes] = useState<string>('');
  const [targetStudentId, setTargetStudentId] = useState<string>(
    currentStudentKey && currentStudentKey !== 'all' ? currentStudentKey : 'me'
  );

  React.useEffect(() => {
    if (!currentStudentKey || currentStudentKey === 'all') {
      setTargetStudentId('me');
      return;
    }
    const matchesStudent = studentsList.some((s) => s.key === currentStudentKey);
    setTargetStudentId(matchesStudent ? currentStudentKey : 'me');
  }, [currentStudentKey, studentsList]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    let targetUser: { userId?: string; userName?: string; userEmail?: string } | undefined = undefined;
    if (targetStudentId !== 'me') {
      const found = studentsList.find(
        (s) =>
          s.key === targetStudentId ||
          s.userId === targetStudentId ||
          s.userEmail === targetStudentId
      );
      if (found && (found.userId || found.userEmail)) {
        targetUser = {
          userId: found.userId || undefined,
          userName: found.userName || undefined,
          userEmail: found.userEmail || undefined,
        };
      }
    }

    const success = await onAddAbsence({
      subjectId,
      date,
      hours: Number(hours),
      justified,
      notes: notes.trim() ? notes.trim() : undefined,
      targetUser,
    });

    if (success) {
      setNotes('');
      setHours(1);
    }
  };

  return (
    <div className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] p-4 sm:p-5 rounded-[2px] h-fit">
      <h2 className="text-sm font-bold text-[var(--ink-primary)] pb-2 border-b border-[var(--rule-hairline)] mb-4">
        Registrar nueva falta
      </h2>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        {studentsList.length > 0 && (
          <div>
            <label
              htmlFor="admin-absence-student"
              className="text-xs font-semibold text-[var(--ink-secondary)] block mb-1.5"
            >
              Asignar falta a
            </label>
            <select
              id="admin-absence-student"
              value={targetStudentId}
              onChange={(e) => setTargetStudentId(e.target.value)}
              className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[2px] px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)]"
            >
              <option value="me">Para mí (mi cuenta personal)</option>
              {studentsList.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.userEmail ? `${s.userName} (${s.userEmail})` : s.userName}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label
            htmlFor="admin-absence-subject"
            className="text-xs font-semibold text-[var(--ink-secondary)] block mb-1.5"
          >
            Módulo / Asignatura
          </label>
          <select
            id="admin-absence-subject"
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value as SubjectId)}
            className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[2px] px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)]"
          >
            {SUBJECT_MODULES.map((m) => (
              <option key={m.id} value={m.id}>
                [{m.code}] {m.name} (Máx: {m.maxAbsenceHours})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="admin-absence-date"
              className="text-xs font-semibold text-[var(--ink-secondary)] block mb-1.5"
            >
              Fecha
            </label>
            <DatePicker id="admin-absence-date" value={date} onChange={setDate} />
          </div>

          <div>
            <span
              id="admin-absence-hours-label"
              className="text-xs font-semibold text-[var(--ink-secondary)] block mb-1.5"
            >
              Horas
            </span>
            <div role="group" aria-labelledby="admin-absence-hours-label" className="flex gap-1.5">
              {[1, 2, 3].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setHours(val)}
                  className={`flex-1 py-2 font-mono-tabular text-xs font-bold rounded-[2px] border transition-colors cursor-pointer ${
                    hours === val
                      ? 'bg-[var(--sig-active-bg)] border-[var(--sig-active)] text-[var(--sig-active)]'
                      : 'bg-[var(--bg-inset)] border-[var(--rule-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {val}h
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <span
            id="admin-absence-type-label"
            className="text-xs font-semibold text-[var(--ink-secondary)] block mb-1.5"
          >
            Tipo de falta
          </span>
          <div role="group" aria-labelledby="admin-absence-type-label" className="flex gap-2">
            <button
              type="button"
              onClick={() => setJustified(false)}
              className={`flex-1 py-2 text-xs font-semibold rounded-[2px] border transition-colors cursor-pointer ${
                !justified
                  ? 'bg-[var(--sig-warn-bg)] border-[rgba(135,82,14,0.45)] text-[var(--sig-warn)]'
                  : 'bg-[var(--bg-inset)] border-[var(--rule-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Injustificada
            </button>
            <button
              type="button"
              onClick={() => setJustified(true)}
              className={`flex-1 py-2 text-xs font-semibold rounded-[2px] border transition-colors cursor-pointer ${
                justified
                  ? 'bg-[var(--sig-ok-bg)] border-[rgba(46,107,70,0.45)] text-[var(--sig-ok)]'
                  : 'bg-[var(--bg-inset)] border-[var(--rule-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Justificada
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="admin-absence-notes"
            className="text-xs font-semibold text-[var(--ink-secondary)] block mb-1.5"
          >
            Motivo u observaciones (opcional)
          </label>
          <input
            id="admin-absence-notes"
            type="text"
            placeholder="Ej. Cita médica, retraso..."
            value={notes}
            maxLength={200}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[2px] px-3 py-2 text-xs text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:outline-none focus:border-[var(--sig-active)]"
          />
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="w-full py-2.5 px-4 rounded-[2px] bg-[var(--sig-active)] hover:bg-[var(--sig-active-hover)] text-[var(--sig-active-ink)] text-xs font-bold transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 mt-1 cursor-pointer"
        >
          <Plus size={15} strokeWidth={2.5} />
          {isPending ? 'Guardando...' : 'Registrar falta'}
        </button>
      </form>
    </div>
  );
}
