'use client';

import React from 'react';
import { Plus, Clock, Trash2, Pencil, Check, ArrowUpRight } from 'lucide-react';
import { AcademicEvent } from '@/types/calendar';
import { AbsenceRecord } from '@/types/absence';
import { SUBJECT_MAP } from '@/data/scheduleData';
import {
  getSchoolDayMarkersForDate,
  SCHOOL_DAY_KIND_META,
} from '@/data/academicCalendarData';
import {
  EVENT_TYPE_META,
  MONTH_NAMES,
  formatAbsenceHours,
  formatReadableDate,
  formatShortDate,
  getRelativeDayLabel,
} from '@/lib/calendarUtils';
import type { CalendarFilterType } from './CalendarToolbar';

const FILTER_TITLE_MAP: Record<CalendarFilterType, string> = {
  all: 'Eventos',
  exam: 'Exámenes',
  assignment: 'Tareas',
  project: 'Proyectos',
  reminder: 'Avisos',
  absence: 'Mis faltas',
};

interface CalendarDaySidebarProps {
  month: number;
  selectedDateStr: string;
  selectedDayEvents: AcademicEvent[];
  selectedDayAbsences: AbsenceRecord[];
  selectedDayAbsenceHours: number;
  monthSummary: {
    total: number;
    exams: number;
    assignments: number;
    projects: number;
  };
  monthAbsenceTotalHours: number;
  monthFilteredCount: number;
  monthAbsenceCount: number;
  directListItems: AcademicEvent[];
  absenceListItems: AbsenceRecord[];
  totalFilteredEventsCount: number;
  totalFilteredAbsencesCount: number;
  upcomingCount: number;
  filterType: CalendarFilterType;
  isFiltered: boolean;
  isAdmin: boolean;
  isSignedIn: boolean;
  isLoading: boolean;
  isAbsencesLoading: boolean;
  draggedEventId: string | null;
  onFilterTypeChange: (type: CalendarFilterType) => void;
  onJumpToDate: (dateStr: string) => void;
  onOpenNewEvent: () => void;
  onOpenEditEvent: (ev: AcademicEvent) => void;
  onOpenAddAbsence?: (dateStr: string) => void;
  onDeleteEvent: (id: string, title: string) => void;
  onToggleEvent: (id: string) => void;
  onDeleteAbsence: (absence: AbsenceRecord) => void;
  onDragStartEvent: (e: React.DragEvent, ev: AcademicEvent) => void;
  onDragEndEvent: () => void;
}

export default function CalendarDaySidebar({
  month,
  selectedDateStr,
  selectedDayEvents,
  selectedDayAbsences,
  selectedDayAbsenceHours,
  monthSummary,
  monthAbsenceTotalHours,
  monthFilteredCount,
  monthAbsenceCount,
  directListItems,
  absenceListItems,
  totalFilteredEventsCount,
  totalFilteredAbsencesCount,
  upcomingCount,
  filterType,
  isFiltered,
  isAdmin,
  isSignedIn,
  isLoading,
  isAbsencesLoading,
  draggedEventId,
  onFilterTypeChange,
  onJumpToDate,
  onOpenNewEvent,
  onOpenEditEvent,
  onOpenAddAbsence,
  onDeleteEvent,
  onToggleEvent,
  onDeleteAbsence,
  onDragStartEvent,
  onDragEndEvent,
}: CalendarDaySidebarProps) {
  const selectedRel = getRelativeDayLabel(selectedDateStr);
  const schoolMarkers = getSchoolDayMarkersForDate(selectedDateStr);

  const directListHeading =
    filterType === 'absence'
      ? monthAbsenceCount > 0
        ? `Tus faltas en ${MONTH_NAMES[month]} (${monthAbsenceCount})`
        : `Tus faltas registradas (${totalFilteredAbsencesCount})`
      : isFiltered
      ? monthFilteredCount > 0
        ? `${FILTER_TITLE_MAP[filterType]} en ${MONTH_NAMES[month]} (${monthFilteredCount})`
        : `${FILTER_TITLE_MAP[filterType]} del curso (${totalFilteredEventsCount})`
      : upcomingCount > 0
      ? 'Próximas fechas del curso'
      : `Eventos de ${MONTH_NAMES[month]}`;

  const monthSummaryBlock = (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-[var(--ink-primary)]">
          Resumen de {MONTH_NAMES[month]}
        </span>
        <span className="font-mono-tabular text-[var(--ink-muted)]">
          {monthSummary.total} eventos
          {monthAbsenceTotalHours > 0
            ? ` · ${formatAbsenceHours(monthAbsenceTotalHours)} faltas`
            : ''}
        </span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--rule-medium)] border-y border-[var(--rule-medium)] bg-[var(--bg-panel)]">
        <button
          type="button"
          onClick={() => onFilterTypeChange(filterType === 'exam' ? 'all' : 'exam')}
          className={`px-2.5 py-2 text-left transition-colors cursor-pointer ${
            filterType === 'exam'
              ? 'bg-[var(--sig-active-bg)]'
              : 'hover:bg-[var(--bg-elevated)]'
          }`}
        >
          <span className="block text-[11px] text-[var(--sig-danger)] font-semibold">
            Exámenes
          </span>
          <span className="font-mono-tabular text-base font-bold text-[var(--ink-primary)]">
            {monthSummary.exams}
          </span>
        </button>
        <button
          type="button"
          onClick={() =>
            onFilterTypeChange(filterType === 'assignment' ? 'all' : 'assignment')
          }
          className={`px-2.5 py-2 text-left transition-colors cursor-pointer ${
            filterType === 'assignment'
              ? 'bg-[var(--sig-active-bg)]'
              : 'hover:bg-[var(--bg-elevated)]'
          }`}
        >
          <span className="block text-[11px] text-[var(--sig-task)] font-semibold">
            Tareas
          </span>
          <span className="font-mono-tabular text-base font-bold text-[var(--ink-primary)]">
            {monthSummary.assignments}
          </span>
        </button>
        <button
          type="button"
          onClick={() => onFilterTypeChange(filterType === 'project' ? 'all' : 'project')}
          className={`px-2.5 py-2 text-left transition-colors cursor-pointer ${
            filterType === 'project'
              ? 'bg-[var(--sig-active-bg)]'
              : 'hover:bg-[var(--bg-elevated)]'
          }`}
        >
          <span className="block text-[11px] text-[var(--sig-event)] font-semibold">
            Proyectos
          </span>
          <span className="font-mono-tabular text-base font-bold text-[var(--ink-primary)]">
            {monthSummary.projects}
          </span>
        </button>
        <button
          type="button"
          onClick={() => onFilterTypeChange(filterType === 'absence' ? 'all' : 'absence')}
          className={`px-2.5 py-2 text-left transition-colors cursor-pointer ${
            filterType === 'absence'
              ? 'bg-[var(--sig-active-bg)]'
              : 'hover:bg-[var(--bg-elevated)]'
          }`}
        >
          <span className="block text-[11px] text-[var(--sig-warn)] font-semibold">
            Mis faltas
          </span>
          <span className="font-mono-tabular text-base font-bold text-[var(--ink-primary)]">
            {isSignedIn ? formatAbsenceHours(monthAbsenceTotalHours) : '—'}
          </span>
        </button>
      </div>
    </div>
  );

  const directListBlock = (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-bold text-[var(--ink-primary)]">
        {directListHeading}
      </span>

      {filterType === 'absence' ? (
        !isSignedIn ? (
          <p className="text-xs text-[var(--ink-muted)] m-0">
            Inicia sesión con tu cuenta para ver tus faltas personales en el calendario.
          </p>
        ) : absenceListItems.length === 0 ? (
          <p className="text-xs text-[var(--ink-muted)] m-0">
            No tienes faltas registradas con este filtro.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--rule-hairline)] border-y border-[var(--rule-hairline)] m-0 p-0 list-none">
            {absenceListItems.slice(0, 8).map((ab) => {
              const subject = SUBJECT_MAP[ab.subjectId];
              const rel = getRelativeDayLabel(ab.date);

              return (
                <li key={ab.id}>
                  <button
                    type="button"
                    onClick={() => onJumpToDate(ab.date)}
                    className="w-full text-left py-2 px-1.5 rounded-[2px] hover:bg-[var(--bg-elevated)] transition-colors duration-100 cursor-pointer flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-[1px] shrink-0 ${
                          ab.justified ? 'bg-[var(--sig-ok)]' : 'bg-[var(--sig-warn)]'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                          {subject ? `${subject.code} · ${subject.shortName}` : ab.subjectId}
                        </div>
                        <div className="font-mono-tabular text-[11px] text-[var(--ink-muted)]">
                          {ab.justified ? 'Justificada' : 'Injustificada'} ·{' '}
                          {formatShortDate(ab.date)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`font-mono-tabular text-[11px] font-bold ${
                          ab.justified ? 'text-[var(--sig-ok)]' : 'text-[var(--sig-warn)]'
                        }`}
                      >
                        {formatAbsenceHours(ab.hours)}
                      </span>
                      <span className={`font-mono-tabular text-[11px] ${rel.cls}`}>
                        {rel.label}
                      </span>
                      <ArrowUpRight size={13} className="text-[var(--ink-muted)]" />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )
      ) : directListItems.length === 0 ? (
        <p className="text-xs text-[var(--ink-muted)] m-0">
          No hay eventos que coincidan con este filtro.
        </p>
      ) : (
        <ul className="divide-y divide-[var(--rule-hairline)] border-y border-[var(--rule-hairline)] m-0 p-0 list-none">
          {directListItems.map((ev) => {
            const meta = EVENT_TYPE_META[ev.type];
            const subject = ev.subjectId !== 'general' ? SUBJECT_MAP[ev.subjectId] : null;
            const rel = getRelativeDayLabel(ev.date);

            return (
              <li key={ev.id}>
                <button
                  type="button"
                  onClick={() => onJumpToDate(ev.date)}
                  className="w-full text-left py-2 px-1.5 rounded-[2px] hover:bg-[var(--bg-elevated)] transition-colors duration-100 cursor-pointer flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dot}`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div
                        className={`text-xs font-semibold truncate ${
                          ev.completed
                            ? 'text-[var(--ink-secondary)]'
                            : 'text-[var(--ink-primary)]'
                        }`}
                      >
                        {ev.title}
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[var(--ink-muted)]">
                        {subject ? subject.code : 'DM2A'} · {meta.label} ·{' '}
                        {formatShortDate(ev.date)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={`font-mono-tabular text-[11px] ${rel.cls}`}>
                      {rel.label}
                    </span>
                    <ArrowUpRight size={13} className="text-[var(--ink-muted)]" />
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );

  return (
    <aside
      aria-label="Agenda del día seleccionado"
      className="flex flex-col gap-5 lg:border-l lg:border-[var(--rule-medium)] lg:pl-6"
    >
      <div className="pb-2.5 border-b border-[var(--ink-primary)] flex items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-[var(--ink-primary)]">
            {formatReadableDate(selectedDateStr)}
          </h3>
          <p className={`text-xs mt-0.5 font-mono-tabular ${selectedRel.cls}`}>
            {selectedRel.label} ·{' '}
            {selectedDayEvents.length === 0 && selectedDayAbsences.length === 0
              ? 'Sin eventos ni faltas'
              : [
                  selectedDayEvents.length > 0
                    ? `${selectedDayEvents.length} anotado${selectedDayEvents.length === 1 ? '' : 's'}`
                    : null,
                  selectedDayAbsences.length > 0
                    ? `${formatAbsenceHours(selectedDayAbsenceHours)} de falta`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isSignedIn && onOpenAddAbsence && (
            <button
              type="button"
              onClick={() => onOpenAddAbsence(selectedDateStr)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[2px] bg-[var(--sig-warn-bg)] hover:bg-[var(--bg-elevated)] border border-[rgba(135,82,14,0.35)] text-xs font-semibold text-[var(--sig-warn)] transition-colors duration-100 cursor-pointer"
            >
              <Plus size={13} /> Falta
            </button>
          )}
          <button
            type="button"
            onClick={onOpenNewEvent}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[2px] bg-[var(--bg-panel)] hover:bg-[var(--bg-elevated)] border border-[var(--rule-medium)] hover:border-[var(--rule-strong)] text-xs font-semibold text-[var(--ink-primary)] transition-colors duration-100 cursor-pointer"
          >
            <Plus size={13} /> Anotar
          </button>
        </div>
      </div>

      {schoolMarkers.length > 0 && (
        <div className="divide-y divide-[var(--rule-hairline)] border-b border-[var(--rule-medium)]">
          {schoolMarkers.map((marker) => {
            const mMeta = SCHOOL_DAY_KIND_META[marker.kind];
            return (
              <div key={marker.id} className="pb-2.5 flex flex-col gap-0.5">
                <span className={`inline-flex items-center gap-1.5 text-xs font-bold ${mMeta.text}`}>
                  <span className={`w-2 h-2 rounded-[1px] shrink-0 ${mMeta.dot}`} aria-hidden="true" />
                  {mMeta.label}
                </span>
                <div className="text-sm font-bold text-[var(--ink-primary)] leading-snug">
                  {marker.title}
                </div>
                <p className="text-xs text-[var(--ink-secondary)] leading-relaxed m-0">
                  {marker.description}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {!isAbsencesLoading && selectedDayAbsences.length > 0 && (
        <div className="flex flex-col gap-2 pb-3 border-b border-[var(--rule-medium)]">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[var(--ink-primary)]">Mis faltas este día</span>
            <span className="font-mono-tabular font-bold text-[var(--sig-warn)]">
              {formatAbsenceHours(selectedDayAbsenceHours)}
            </span>
          </div>
          <div className="divide-y divide-[var(--rule-hairline)] border-y border-[var(--rule-hairline)] bg-[var(--bg-panel)]">
            {selectedDayAbsences.map((ab) => {
              const subject = SUBJECT_MAP[ab.subjectId];
              return (
                <div
                  key={ab.id}
                  className="px-3 py-2.5 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0 flex flex-col gap-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`inline-flex items-center gap-1.5 font-bold ${
                          ab.justified ? 'text-[var(--sig-ok)]' : 'text-[var(--sig-warn)]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-[1px] ${
                            ab.justified ? 'bg-[var(--sig-ok)]' : 'bg-[var(--sig-warn)]'
                          }`}
                          aria-hidden="true"
                        />
                        {ab.justified ? 'Justificada' : 'Injustificada'}
                      </span>
                      <span className="font-mono-tabular font-bold text-[var(--ink-primary)]">
                        {subject ? subject.code : ab.subjectId}
                      </span>
                      <span className="font-mono-tabular font-bold text-[var(--ink-primary)]">
                        · {formatAbsenceHours(ab.hours)}
                      </span>
                    </div>
                    {subject && (
                      <span className="text-xs text-[var(--ink-secondary)] truncate">
                        {subject.name}
                      </span>
                    )}
                    {ab.notes && (
                      <p className="text-xs text-[var(--ink-muted)] m-0 leading-snug">
                        {ab.notes}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteAbsence(ab)}
                    className="p-1 text-[var(--ink-muted)] hover:text-[var(--sig-danger)] transition-colors cursor-pointer shrink-0"
                    title="Eliminar falta"
                    aria-label={`Eliminar falta de ${subject?.shortName || ab.subjectId}`}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="flex flex-col gap-3" aria-busy="true">
          <span className="tech-skeleton h-9 w-full block" />
          <span className="tech-skeleton h-16 w-full block" />
        </div>
      ) : selectedDayEvents.length > 0 ? (
        <div className="divide-y divide-[var(--rule-hairline)] border-b border-[var(--rule-medium)]">
          {selectedDayEvents.map((ev) => {
            const meta = EVENT_TYPE_META[ev.type];
            const subject = ev.subjectId !== 'general' ? SUBJECT_MAP[ev.subjectId] : null;

            return (
              <div
                key={ev.id}
                draggable={isAdmin}
                onDragStart={(e) => onDragStartEvent(e, ev)}
                onDragEnd={onDragEndEvent}
                className={`py-3 flex flex-col gap-1.5 transition-colors ${
                  ev.completed ? 'opacity-65' : ''
                } ${isAdmin ? 'cursor-grab active:cursor-grabbing' : ''} ${
                  draggedEventId === ev.id ? 'opacity-45' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`inline-flex items-center gap-1.5 font-bold ${meta.text}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} aria-hidden="true" />
                      {meta.label}
                    </span>
                    <span className="font-mono-tabular font-bold text-[var(--ink-primary)]">
                      {subject ? subject.code : 'DM2A'}
                    </span>
                    {ev.isOfficial && (
                      <span className="font-mono-tabular text-[11px] font-semibold text-[var(--sig-event)]">
                        · Oficial
                      </span>
                    )}
                  </div>

                  {isAdmin && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenEditEvent(ev)}
                        className="p-1 text-[var(--ink-muted)] hover:text-[var(--sig-active)] transition-colors cursor-pointer"
                        title="Editar evento"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteEvent(ev.id, ev.title)}
                        className="p-1 text-[var(--ink-muted)] hover:text-[var(--sig-danger)] transition-colors cursor-pointer"
                        title="Eliminar evento"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <h4 className="text-sm font-bold text-[var(--ink-primary)] leading-snug">
                    {ev.title}
                  </h4>
                  {subject && (
                    <span className="text-xs text-[var(--ink-secondary)]">{subject.name}</span>
                  )}
                </div>

                {ev.description && (
                  <p className="text-xs text-[var(--ink-secondary)] leading-relaxed m-0">
                    {ev.description}
                  </p>
                )}

                <div className="flex items-center justify-between gap-2 pt-1 text-xs text-[var(--ink-muted)]">
                  <div className="flex items-center gap-2.5 font-mono-tabular">
                    {ev.time && (
                      <span className="inline-flex items-center gap-1 text-[var(--ink-secondary)]">
                        <Clock size={12} /> {ev.time}
                      </span>
                    )}
                    <span className="truncate max-w-[160px]">
                      {ev.authorName || 'Grupo DM2A'}
                    </span>
                  </div>

                  {isAdmin ? (
                    <button
                      type="button"
                      onClick={() => onToggleEvent(ev.id)}
                      className={`inline-flex items-center gap-1 font-mono-tabular text-xs font-semibold px-2 py-0.5 rounded-[2px] border transition-colors cursor-pointer ${
                        ev.completed
                          ? 'bg-[var(--sig-ok-bg)] text-[var(--sig-ok)] border-[rgba(46,107,70,0.4)]'
                          : 'bg-[var(--bg-panel)] text-[var(--ink-secondary)] border-[var(--rule-medium)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      <Check size={12} />
                      {ev.completed ? 'Hecho' : 'Completar'}
                    </button>
                  ) : (
                    <span
                      className={`font-mono-tabular text-xs font-semibold ${
                        ev.completed ? 'text-[var(--sig-ok)]' : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {ev.completed ? 'Completado' : 'Pendiente'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : !isFiltered && selectedDayAbsences.length === 0 ? (
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--rule-hairline)] text-xs">
          <span className="text-[var(--ink-muted)]">
            {schoolMarkers.length > 0
              ? 'Día marcado en el calendario escolar.'
              : 'Fecha libre sin exámenes ni entregas.'}
          </span>
          <button
            type="button"
            onClick={onOpenNewEvent}
            className="text-[var(--sig-active)] hover:underline font-semibold shrink-0 cursor-pointer"
          >
            + Añadir este día
          </button>
        </div>
      ) : null}

      {selectedDayEvents.length === 0 && selectedDayAbsences.length === 0 && isFiltered ? (
        <>
          {directListBlock}
          {monthSummaryBlock}
        </>
      ) : (
        <>
          {monthSummaryBlock}
          {directListBlock}
        </>
      )}
    </aside>
  );
}
