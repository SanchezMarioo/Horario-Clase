'use client';

import React from 'react';
import { CalendarPlus, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { CalendarEventType } from '@/types/calendar';
import { SubjectId } from '@/types/schedule';
import { SUBJECT_MODULES } from '@/data/scheduleData';
import { MONTH_NAMES } from '@/lib/calendarUtils';

export type CalendarFilterType = 'all' | CalendarEventType | 'absence';

const TYPE_FILTERS: ReadonlyArray<{
  id: CalendarFilterType;
  label: string;
  dot: string | null;
  isSquare: boolean;
}> = [
  { id: 'all', label: 'Todos', dot: null, isSquare: false },
  { id: 'exam', label: 'Exámenes', dot: 'bg-[var(--sig-danger)]', isSquare: false },
  { id: 'assignment', label: 'Tareas', dot: 'bg-[var(--sig-task)]', isSquare: false },
  { id: 'project', label: 'Proyectos', dot: 'bg-[var(--sig-event)]', isSquare: false },
  { id: 'absence', label: 'Faltas', dot: 'bg-[var(--sig-warn)]', isSquare: true },
];

interface CalendarToolbarProps {
  year: number;
  month: number;
  effectiveSubjectFilter: 'all' | SubjectId;
  filterType: CalendarFilterType;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onGoToday: () => void;
  onSubjectFilterChange: (subjectId: 'all' | SubjectId) => void;
  onFilterTypeChange: (type: CalendarFilterType) => void;
  onOpenNewEvent: () => void;
  onOpenSubscribe?: () => void;
}

export default function CalendarToolbar({
  year,
  month,
  effectiveSubjectFilter,
  filterType,
  onPrevMonth,
  onNextMonth,
  onGoToday,
  onSubjectFilterChange,
  onFilterTypeChange,
  onOpenNewEvent,
  onOpenSubscribe,
}: CalendarToolbarProps) {
  return (
    <div className="pb-3 border-b border-[var(--rule-medium)] flex flex-wrap justify-between items-center gap-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="inline-flex items-center bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[2px]">
          <button
            type="button"
            onClick={onPrevMonth}
            aria-label="Mes anterior"
            className="p-1.5 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)] transition-colors duration-100 cursor-pointer border-r border-[var(--rule-hairline)]"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            onClick={onNextMonth}
            aria-label="Mes siguiente"
            className="p-1.5 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)] transition-colors duration-100 cursor-pointer"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        <h2 className="text-lg sm:text-xl font-bold text-[var(--ink-primary)] tracking-[-0.015em]">
          {MONTH_NAMES[month]}{' '}
          <span className="font-mono-tabular text-[var(--ink-muted)] font-medium">{year}</span>
        </h2>

        <button
          type="button"
          onClick={onGoToday}
          className="font-mono-tabular text-xs font-semibold px-2.5 py-1 rounded-[2px] bg-[var(--bg-panel)] border border-[var(--rule-medium)] text-[var(--sig-active)] hover:border-[var(--sig-active)] transition-colors duration-100 cursor-pointer"
        >
          Hoy
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Filtrar calendario por módulo"
          value={effectiveSubjectFilter}
          onChange={(e) => onSubjectFilterChange(e.target.value as 'all' | SubjectId)}
          className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[2px] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)] cursor-pointer"
        >
          <option value="all">Todos los módulos</option>
          {SUBJECT_MODULES.map((mod) => (
            <option key={mod.id} value={mod.id}>
              {mod.code} · {mod.shortName}
            </option>
          ))}
        </select>

        <div className="inline-flex flex-wrap items-center gap-1">
          {TYPE_FILTERS.map((f) => {
            const active = filterType === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onFilterTypeChange(f.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-[2px] border transition-colors duration-100 cursor-pointer ${
                  active
                    ? 'bg-[var(--ink-primary)] border-[var(--ink-primary)] text-[var(--bg-panel)] font-semibold'
                    : 'bg-transparent border-[var(--rule-hairline)] text-[var(--ink-secondary)] hover:border-[var(--rule-strong)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-panel)]'
                }`}
              >
                {f.dot && (
                  <span
                    className={`w-1.5 h-1.5 ${f.isSquare ? 'rounded-[1px]' : 'rounded-full'} ${
                      active ? 'bg-[var(--bg-panel)]' : f.dot
                    }`}
                    aria-hidden="true"
                  />
                )}
                <span>{f.label}</span>
              </button>
            );
          })}
        </div>

        {onOpenSubscribe && (
          <button
            type="button"
            onClick={onOpenSubscribe}
            title="Suscribirse en iPhone o Google Calendar (.ics)"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[2px] bg-[var(--bg-panel)] hover:bg-[var(--bg-elevated)] border border-[var(--rule-medium)] hover:border-[var(--rule-strong)] text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors duration-100 cursor-pointer"
          >
            <CalendarPlus size={14} /> Suscribir (.ics)
          </button>
        )}

        <button
          type="button"
          onClick={onOpenNewEvent}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] bg-[var(--sig-active)] hover:bg-[var(--sig-active-hover)] text-[var(--sig-active-ink)] text-xs font-bold transition-colors duration-100 cursor-pointer"
        >
          <Plus size={14} strokeWidth={2.5} /> Añadir evento
        </button>
      </div>
    </div>
  );
}
