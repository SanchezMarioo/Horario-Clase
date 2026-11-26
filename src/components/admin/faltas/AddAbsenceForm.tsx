'use client';

import React, { useState } from 'react';
import { Plus, Calendar, Clock, FileText } from 'lucide-react';
import { SubjectId } from '@/types/schedule';
import { SUBJECT_MODULES } from '@/data/scheduleData';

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
  studentsList?: { userId: string; userName: string; userEmail: string }[];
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
    if (currentStudentKey && currentStudentKey !== 'all') {
      setTargetStudentId(currentStudentKey);
    }
  }, [currentStudentKey]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    let targetUser: { userId?: string; userName?: string; userEmail?: string } | undefined = undefined;
    if (targetStudentId !== 'me') {
      const found = studentsList.find(
        (s) => s.userId === targetStudentId || s.userEmail === targetStudentId
      );
      if (found) {
        targetUser = {
          userId: found.userId,
          userName: found.userName,
          userEmail: found.userEmail,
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
    <div className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] p-4 sm:p-5 rounded-[4px] h-fit">
      <h2 className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-secondary)] mb-4 flex items-center gap-2">
        <Plus className="text-[var(--sig-active)]" size={15} /> Apuntar Nueva Falta
      </h2>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        {studentsList.length > 0 && (
          <div>
            <label className="font-mono-tabular text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)] block mb-1.5">
              Asignar Falta a
            </label>
            <select
              value={targetStudentId}
              onChange={(e) => setTargetStudentId(e.target.value)}
              className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[3px] px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)]"
            >
              <option value="me">Para mí (Mi cuenta personal)</option>
              {studentsList.map((s) => (
                <option key={s.userId} value={s.userId}>
                  {s.userName} ({s.userEmail})
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="font-mono-tabular text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)] block mb-1.5">
            Módulo / Asignatura
          </label>
          <select
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value as SubjectId)}
            className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[3px] px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)]"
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
            <label className="font-mono-tabular text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)] mb-1.5 flex items-center gap-1">
              <Calendar size={12} className="text-[var(--sig-active)]" /> Fecha
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[3px] px-3 py-2 text-xs font-mono-tabular text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)]"
            />
          </div>

          <div>
            <label className="font-mono-tabular text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)] mb-1.5 flex items-center gap-1">
              <Clock size={12} className="text-[var(--sig-active)]" /> Horas
            </label>
            <div className="flex gap-1.5">
              {[1, 2, 3].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setHours(val)}
                  className={`flex-1 py-2 font-mono-tabular text-xs font-bold rounded-[3px] border transition-colors cursor-pointer ${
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
          <label className="font-mono-tabular text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)] block mb-1.5">
            Tipo de Falta
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setJustified(false)}
              className={`flex-1 py-2 text-xs font-semibold rounded-[3px] border transition-colors cursor-pointer ${
                !justified
                  ? 'bg-[var(--sig-warn-bg)] border-[rgba(245,158,11,0.45)] text-[var(--sig-warn)]'
                  : 'bg-[var(--bg-inset)] border-[var(--rule-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Injustificada
            </button>
            <button
              type="button"
              onClick={() => setJustified(true)}
              className={`flex-1 py-2 text-xs font-semibold rounded-[3px] border transition-colors cursor-pointer ${
                justified
                  ? 'bg-[var(--sig-ok-bg)] border-[rgba(74,222,128,0.45)] text-[var(--sig-ok)]'
                  : 'bg-[var(--bg-inset)] border-[var(--rule-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Justificada
            </button>
          </div>
        </div>

        <div>
          <label className="font-mono-tabular text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)] mb-1.5 flex items-center gap-1">
            <FileText size={12} /> Motivo / Observaciones (opcional)
          </label>
          <input
            type="text"
            placeholder="Ej. Cita médica, retraso..."
            value={notes}
            maxLength={200}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[3px] px-3 py-2 text-xs text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:outline-none focus:border-[var(--sig-active)]"
          />
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="w-full py-2.5 px-4 rounded-[3px] bg-[var(--sig-active)] hover:bg-[#4adeaa] text-[#05140e] text-xs font-bold transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 mt-1 cursor-pointer"
        >
          <Plus size={15} strokeWidth={2.5} />
          {isPending ? 'Guardando...' : 'Registrar Falta'}
        </button>
      </form>
    </div>
  );
}
