'use client';

import React, { memo } from 'react';
import { Plus } from 'lucide-react';
import { AcademicEvent } from '@/types/calendar';
import { AbsenceRecord } from '@/types/absence';
import { SUBJECT_MAP } from '@/data/scheduleData';
import {
  getSchoolDayMarkersForDate,
  SCHOOL_DAY_KIND_META,
} from '@/data/academicCalendarData';
import {
  CalendarGridCell,
  EVENT_TYPE_META,
  formatAbsenceHours,
} from '@/lib/calendarUtils';

export interface DayAbsencesInfo {
  items: AbsenceRecord[];
  totalHours: number;
  hasUnjustified: boolean;
}

const EMPTY_EVENTS: AcademicEvent[] = [];

interface CalendarDayCellProps {
  cell: CalendarGridCell;
  dayEvents?: AcademicEvent[];
  dayAbsencesInfo?: DayAbsencesInfo;
  isSelected: boolean;
  isToday: boolean;
  isDragOver: boolean;
  draggingEventIdInCell: string | null;
  isAdmin: boolean;
  isLoading: boolean;
  onSelectDate: (dateStr: string) => void;
  onQuickAddEvent: (dateStr: string) => void;
  onDragStartEvent: (e: React.DragEvent, ev: AcademicEvent) => void;
  onDragEndEvent: () => void;
  onDragOverCell: (e: React.DragEvent, dateStr: string) => void;
  onDragLeaveCell: (dateStr: string) => void;
  onDropOnCell: (e: React.DragEvent, dateStr: string) => void;
}

function CalendarDayCellComponent({
  cell,
  dayEvents = EMPTY_EVENTS,
  dayAbsencesInfo,
  isSelected,
  isToday,
  isDragOver,
  draggingEventIdInCell,
  isAdmin,
  isLoading,
  onSelectDate,
  onQuickAddEvent,
  onDragStartEvent,
  onDragEndEvent,
  onDragOverCell,
  onDragLeaveCell,
  onDropOnCell,
}: CalendarDayCellProps) {
  const dayAbsences = dayAbsencesInfo?.items ?? [];
  const dayAbsenceHours = dayAbsencesInfo?.totalHours ?? 0;
  const hasUnjustifiedAbsence = dayAbsencesInfo?.hasUnjustified ?? false;
  const schoolMarkers = getSchoolDayMarkersForDate(cell.dateStr);
  const primaryMarker = schoolMarkers[0];
  const markerMeta = primaryMarker ? SCHOOL_DAY_KIND_META[primaryMarker.kind] : null;

  return (
    <div
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        onSelectDate(cell.dateStr);
      }}
      onDoubleClick={() => onQuickAddEvent(cell.dateStr)}
      onDragOver={(e) => onDragOverCell(e, cell.dateStr)}
      onDragLeave={() => onDragLeaveCell(cell.dateStr)}
      onDrop={(e) => onDropOnCell(e, cell.dateStr)}
      className={`group min-h-[62px] sm:min-h-[98px] p-1.5 sm:p-2 text-left transition-colors duration-100 cursor-pointer flex flex-col justify-between gap-1 sm:gap-1.5 select-none ${
        isDragOver || isSelected
          ? 'bg-[var(--sig-active-bg)] shadow-[inset_0_0_0_1.5px_var(--sig-active)]'
          : markerMeta
          ? markerMeta.cellBg
          : cell.isCurrentMonth
          ? 'bg-[var(--bg-panel)] hover:bg-[var(--bg-elevated)]'
          : 'bg-[var(--bg-inset)] hover:bg-[var(--bg-elevated)]'
      }`}
    >
      <div className="flex items-center justify-between gap-1 w-full">
        <button
          type="button"
          onClick={() => onSelectDate(cell.dateStr)}
          aria-label={`Seleccionar día ${cell.dateStr}`}
          aria-pressed={isSelected}
          className={`font-mono-tabular text-xs font-bold leading-none px-1.5 py-1 rounded-[2px] cursor-pointer ${
            isToday
              ? 'bg-[var(--sig-active)] text-[var(--sig-active-ink)]'
              : isSelected
              ? 'text-[var(--sig-active)]'
              : cell.isCurrentMonth
              ? 'text-[var(--ink-primary)]'
              : 'text-[var(--ink-muted)]'
          }`}
        >
          {cell.dayNumber}
        </button>

        <div className="flex items-center gap-1">
          {dayAbsences.length > 0 && (
            <span
              title={`${dayAbsences.length} ${dayAbsences.length === 1 ? 'falta' : 'faltas'} (${formatAbsenceHours(dayAbsenceHours)})`}
              className={`hidden sm:inline-flex items-center gap-1 font-mono-tabular text-[10px] font-bold px-1 py-0.5 rounded-[2px] border leading-none ${
                hasUnjustifiedAbsence
                  ? 'bg-[var(--sig-warn-bg)] text-[var(--sig-warn)] border-[rgba(135,82,14,0.28)]'
                  : 'bg-[var(--sig-ok-bg)] text-[var(--sig-ok)] border-[rgba(46,107,70,0.28)]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-[1px] shrink-0 ${
                  hasUnjustifiedAbsence ? 'bg-[var(--sig-warn)]' : 'bg-[var(--sig-ok)]'
                }`}
                aria-hidden="true"
              />
              <span>{formatAbsenceHours(dayAbsenceHours)}</span>
            </span>
          )}
          {dayEvents.length > 0 && (
            <span className="font-mono-tabular text-[11px] font-semibold text-[var(--ink-muted)]">
              {dayEvents.length}
            </span>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickAddEvent(cell.dateStr);
            }}
            aria-label={`Añadir evento el ${cell.dateStr}`}
            className="hidden sm:inline-flex opacity-0 group-hover:opacity-100 focus:opacity-100 p-0.5 text-[var(--ink-muted)] hover:text-[var(--sig-active)] transition-opacity cursor-pointer"
          >
            <Plus size={12} />
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-1 w-full">
          {cell.isCurrentMonth && cell.dayNumber % 5 === 0 && (
            <span className="tech-skeleton h-3.5 w-full block" />
          )}
        </div>
      ) : dayEvents.length > 0 || dayAbsences.length > 0 || primaryMarker ? (
        <>
          <div className="flex sm:hidden flex-wrap items-center gap-1 pt-0.5">
            {primaryMarker && markerMeta && (
              <span
                title={primaryMarker.title}
                className={`w-2 h-2 rounded-[1px] ${markerMeta.dot}`}
                aria-hidden="true"
              />
            )}
            {dayEvents.slice(0, 3).map((ev) => {
              const meta = EVENT_TYPE_META[ev.type];
              return (
                <span
                  key={ev.id}
                  className={`w-2 h-2 rounded-full ${
                    ev.completed ? 'opacity-65' : ''
                  } ${meta.dot}`}
                  aria-hidden="true"
                />
              );
            })}
            {dayAbsences.slice(0, 2).map((ab) => (
              <span
                key={ab.id}
                className={`w-2 h-2 rounded-[1px] ${
                  ab.justified ? 'bg-[var(--sig-ok)]' : 'bg-[var(--sig-warn)]'
                }`}
                aria-hidden="true"
              />
            ))}
          </div>

          <div className="hidden sm:flex flex-col gap-1 w-full">
            {primaryMarker && markerMeta && (
              <div
                title={`${primaryMarker.title} — ${primaryMarker.description}`}
                className={`text-[11px] leading-[1.2] font-semibold truncate flex items-center gap-1 ${markerMeta.text}`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-[1px] shrink-0 ${markerMeta.dot}`}
                  aria-hidden="true"
                />
                <span className="truncate">{primaryMarker.shortLabel}</span>
              </div>
            )}
            {dayEvents.slice(0, 2).map((ev) => {
              const meta = EVENT_TYPE_META[ev.type];
              const subject = ev.subjectId !== 'general' ? SUBJECT_MAP[ev.subjectId] : null;
              return (
                <div
                  key={ev.id}
                  draggable={isAdmin}
                  onDragStart={(e) => onDragStartEvent(e, ev)}
                  onDragEnd={onDragEndEvent}
                  title={ev.title}
                  className={`block text-[11.5px] leading-[1.28] line-clamp-2 ${
                    ev.completed
                      ? 'text-[var(--ink-secondary)]'
                      : 'text-[var(--ink-primary)]'
                  } ${isAdmin ? 'cursor-grab active:cursor-grabbing' : ''} ${
                    draggingEventIdInCell === ev.id ? 'opacity-40' : ''
                  }`}
                >
                  <span
                    className={`inline-block w-1.5 h-1.5 rounded-full mr-1.5 align-middle ${meta.dot}`}
                    aria-hidden="true"
                  />
                  <strong className="font-mono-tabular font-bold text-[var(--ink-primary)]">
                    {subject ? subject.code : meta.label}
                  </strong>{' '}
                  <span className="text-[var(--ink-secondary)]">{ev.title}</span>
                </div>
              );
            })}
            {dayEvents.length > 2 && (
              <span className="font-mono-tabular text-[11px] font-semibold text-[var(--sig-active)]">
                +{dayEvents.length - 2} más
              </span>
            )}

            {dayEvents.length < 2 &&
              dayAbsences.slice(0, 2 - dayEvents.length).map((ab) => {
                const subject = SUBJECT_MAP[ab.subjectId];
                return (
                  <div
                    key={ab.id}
                    title={`${subject?.name || ab.subjectId} · ${formatAbsenceHours(ab.hours)} · ${
                      ab.justified ? 'Justificada' : 'Injustificada'
                    }`}
                    className="block text-[11px] leading-[1.25] truncate"
                  >
                    <span
                      className={`inline-block w-1.5 h-1.5 rounded-[1px] mr-1.5 align-middle ${
                        ab.justified ? 'bg-[var(--sig-ok)]' : 'bg-[var(--sig-warn)]'
                      }`}
                      aria-hidden="true"
                    />
                    <strong className="font-mono-tabular font-bold text-[var(--ink-primary)]">
                      {subject ? subject.code : 'FALTA'}
                    </strong>{' '}
                    <span
                      className={`font-mono-tabular font-semibold ${
                        ab.justified ? 'text-[var(--sig-ok)]' : 'text-[var(--sig-warn)]'
                      }`}
                    >
                      {formatAbsenceHours(ab.hours)}
                    </span>{' '}
                    <span className="text-[var(--ink-muted)]">
                      {ab.justified ? 'Justif.' : 'Falta'}
                    </span>
                  </div>
                );
              })}
            {dayEvents.length < 2 && dayAbsences.length > 2 - dayEvents.length && (
              <span className="font-mono-tabular text-[11px] font-semibold text-[var(--sig-warn)]">
                +{dayAbsences.length - (2 - dayEvents.length)} faltas más
              </span>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}

export default memo(CalendarDayCellComponent);
