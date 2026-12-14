'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { AcademicEvent } from '@/types/calendar';
import { AbsenceRecord } from '@/types/absence';
import { SubjectId } from '@/types/schedule';
import {
  WEEKDAYS,
  buildMonthGrid,
  compareIsoDatesAsc,
  compareIsoDatesDesc,
  getLocalTodayIso,
} from '@/lib/calendarUtils';
import { useCalendarMutations } from './useCalendarMutations';
import CalendarToolbar, { CalendarFilterType } from './CalendarToolbar';
import CalendarDayCell, { DayAbsencesInfo } from './CalendarDayCell';
import CalendarDaySidebar from './CalendarDaySidebar';

const loadAddEventModal = () => import('./AddEventModal');
const AddEventModal = dynamic(loadAddEventModal);
const CalendarSubscribeModal = dynamic(() => import('./CalendarSubscribeModal'));
const EMPTY_ABSENCES: AbsenceRecord[] = [];

interface CalendarMonthViewProps {
  events: AcademicEvent[];
  absences?: AbsenceRecord[];
  activeSubjectFilter?: 'all' | SubjectId;
  onSelectSubjectFilter?: (subjectId: 'all' | SubjectId) => void;
  onRefresh?: () => void;
  onAbsenceDeleted?: (deletedId: string) => void;
  onAbsenceChanged?: () => void;
  onOpenAddAbsence?: (dateStr: string) => void;
  isAdmin?: boolean;
  isSignedIn?: boolean;
  isLoading?: boolean;
  isAbsencesLoading?: boolean;
}

export default function CalendarMonthView({
  events,
  absences = EMPTY_ABSENCES,
  activeSubjectFilter,
  onSelectSubjectFilter,
  onRefresh,
  onAbsenceDeleted,
  onAbsenceChanged,
  onOpenAddAbsence,
  isAdmin = false,
  isSignedIn = false,
  isLoading = false,
  isAbsencesLoading = false,
}: CalendarMonthViewProps) {
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [selectedDateStr, setSelectedDateStr] = useState<string>(() => getLocalTodayIso());
  const [filterType, setFilterType] = useState<CalendarFilterType>('all');
  const [localSubjectFilter, setLocalSubjectFilter] = useState<'all' | SubjectId>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubscribeModalOpen, setIsSubscribeModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<AcademicEvent | null>(null);

  useEffect(() => {
    if (isAdmin) {
      void loadAddEventModal();
    }
  }, [isAdmin]);

  const {
    optimisticEvents,
    optimisticAbsences,
    draggedEvent,
    dragOverDateStr,
    handleDeleteAbsence,
    handleDeleteEvent,
    handleToggleEvent,
    handleDragStartEvent,
    handleDragEndEvent,
    handleDragOverCell,
    handleDragLeaveCell,
    handleDropOnCell,
  } = useCalendarMutations({
    events,
    absences,
    isAdmin,
    onSelectDate: setSelectedDateStr,
    onRefresh,
    onAbsenceDeleted,
    onAbsenceChanged,
  });

  const effectiveSubjectFilter = activeSubjectFilter ?? localSubjectFilter;
  const setEffectiveSubjectFilter = useCallback(
    (id: 'all' | SubjectId) => {
      if (onSelectSubjectFilter) {
        onSelectSubjectFilter(id);
      } else {
        setLocalSubjectFilter(id);
      }
    },
    [onSelectSubjectFilter]
  );

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const todayStr = getLocalTodayIso();

  const handlePrevMonth = useCallback(
    () => setCurrentDate(new Date(year, month - 1, 1)),
    [year, month]
  );
  const handleNextMonth = useCallback(
    () => setCurrentDate(new Date(year, month + 1, 1)),
    [year, month]
  );
  const handleGoToday = useCallback(() => {
    const today = new Date();
    setCurrentDate(today);
    setSelectedDateStr(getLocalTodayIso());
  }, []);

  const handleJumpToDate = useCallback((dateStr: string) => {
    const [y, m] = dateStr.split('-').map(Number);
    setCurrentDate(new Date(y, m - 1, 1));
    setSelectedDateStr(dateStr);
  }, []);

  const handleOpenNewEvent = useCallback(() => {
    setEditingEvent(null);
    setIsModalOpen(true);
  }, []);

  const handleQuickAddEvent = useCallback((dateStr: string) => {
    setSelectedDateStr(dateStr);
    setEditingEvent(null);
    setIsModalOpen(true);
  }, []);

  const handleOpenEditEvent = useCallback((ev: AcademicEvent) => {
    setEditingEvent(ev);
    setIsModalOpen(true);
  }, []);

  const calendarCells = useMemo(() => buildMonthGrid(year, month), [year, month]);

  const filteredEvents = useMemo(() => {
    if (filterType === 'absence') return [];
    return optimisticEvents.filter((ev) => {
      if (filterType !== 'all' && ev.type !== filterType) return false;
      if (
        effectiveSubjectFilter !== 'all' &&
        ev.subjectId !== effectiveSubjectFilter &&
        ev.subjectId !== 'general'
      ) {
        return false;
      }
      return true;
    });
  }, [optimisticEvents, filterType, effectiveSubjectFilter]);

  const filteredAbsences = useMemo(() => {
    if (filterType !== 'all' && filterType !== 'absence') return [];
    return optimisticAbsences.filter((a) => {
      if (effectiveSubjectFilter !== 'all' && a.subjectId !== effectiveSubjectFilter) {
        return false;
      }
      return true;
    });
  }, [optimisticAbsences, filterType, effectiveSubjectFilter]);

  const eventsByDate = useMemo(() => {
    const map: Record<string, AcademicEvent[]> = {};
    for (const ev of filteredEvents) {
      if (!map[ev.date]) map[ev.date] = [];
      map[ev.date].push(ev);
    }
    return map;
  }, [filteredEvents]);

  const absencesInfoByDate = useMemo(() => {
    const map: Record<string, DayAbsencesInfo> = {};
    for (const ab of filteredAbsences) {
      let info = map[ab.date];
      if (!info) {
        info = { items: [], totalHours: 0, hasUnjustified: false };
        map[ab.date] = info;
      }
      info.items.push(ab);
      info.totalHours += ab.hours;
      if (!ab.justified) info.hasUnjustified = true;
    }
    return map;
  }, [filteredAbsences]);

  const selectedDayEvents = eventsByDate[selectedDateStr] ?? [];
  const selectedDayAbsencesInfo = absencesInfoByDate[selectedDateStr];
  const selectedDayAbsences = selectedDayAbsencesInfo?.items ?? [];
  const selectedDayAbsenceHours = selectedDayAbsencesInfo?.totalHours ?? 0;

  // Conteo de resumen mensual independiente de filterType en un único recorrido
  const monthEventsBase = useMemo(() => {
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}-`;
    const eventsInMonth: AcademicEvent[] = [];
    let exams = 0;
    let assignments = 0;
    let projects = 0;

    for (const ev of optimisticEvents) {
      if (!ev.date.startsWith(prefix)) continue;
      if (
        effectiveSubjectFilter !== 'all' &&
        ev.subjectId !== effectiveSubjectFilter &&
        ev.subjectId !== 'general'
      ) {
        continue;
      }
      eventsInMonth.push(ev);
      if (ev.type === 'exam') exams += 1;
      else if (ev.type === 'assignment') assignments += 1;
      else if (ev.type === 'project') projects += 1;
    }

    return {
      total: eventsInMonth.length,
      exams,
      assignments,
      projects,
      eventsInMonth,
    };
  }, [optimisticEvents, year, month, effectiveSubjectFilter]);

  const monthFilteredEvents = useMemo(() => {
    if (filterType === 'absence') return [];
    if (filterType === 'all') return monthEventsBase.eventsInMonth;
    return monthEventsBase.eventsInMonth.filter((e) => e.type === filterType);
  }, [monthEventsBase.eventsInMonth, filterType]);

  const monthAbsenceSummary = useMemo(() => {
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}-`;
    const items: AbsenceRecord[] = [];
    let totalHours = 0;

    for (const a of optimisticAbsences) {
      if (!a.date.startsWith(prefix)) continue;
      if (effectiveSubjectFilter !== 'all' && a.subjectId !== effectiveSubjectFilter) {
        continue;
      }
      items.push(a);
      totalHours += a.hours;
    }

    items.sort((a, b) => compareIsoDatesDesc(a.date, b.date));
    return {
      count: items.length,
      totalHours,
      items,
    };
  }, [optimisticAbsences, year, month, effectiveSubjectFilter]);

  const upcomingList = useMemo(() => {
    return filteredEvents
      .filter((e) => e.date >= todayStr && !e.completed)
      .sort((a, b) => compareIsoDatesAsc(a.date, b.date))
      .slice(0, 6);
  }, [filteredEvents, todayStr]);

  const filteredSortedAll = useMemo(() => {
    const upcoming: AcademicEvent[] = [];
    const past: AcademicEvent[] = [];
    for (const e of filteredEvents) {
      if (e.date >= todayStr) upcoming.push(e);
      else past.push(e);
    }
    upcoming.sort((a, b) => compareIsoDatesAsc(a.date, b.date));
    past.sort((a, b) => compareIsoDatesDesc(a.date, b.date));
    return [...upcoming, ...past];
  }, [filteredEvents, todayStr]);

  const sortedMonthFiltered = useMemo(() => {
    const upcoming: AcademicEvent[] = [];
    const past: AcademicEvent[] = [];
    for (const e of monthFilteredEvents) {
      if (e.date >= todayStr) upcoming.push(e);
      else past.push(e);
    }
    upcoming.sort((a, b) => compareIsoDatesAsc(a.date, b.date));
    past.sort((a, b) => compareIsoDatesDesc(a.date, b.date));
    return [...upcoming, ...past];
  }, [monthFilteredEvents, todayStr]);

  const sortedAllAbsences = useMemo(
    () =>
      filteredAbsences
        .slice()
        .sort((a, b) => compareIsoDatesDesc(a.date, b.date)),
    [filteredAbsences]
  );

  const isFiltered = filterType !== 'all' || effectiveSubjectFilter !== 'all';
  const absenceListItems =
    monthAbsenceSummary.items.length > 0 ? monthAbsenceSummary.items : sortedAllAbsences;

  const directListItems = isFiltered
    ? sortedMonthFiltered.length > 0
      ? sortedMonthFiltered
      : filteredSortedAll
    : upcomingList.length > 0
    ? upcomingList
    : sortedMonthFiltered.slice(0, 6);

  return (
    <div className="w-full flex flex-col gap-4">
      <CalendarToolbar
        year={year}
        month={month}
        effectiveSubjectFilter={effectiveSubjectFilter}
        filterType={filterType}
        onPrevMonth={handlePrevMonth}
        onNextMonth={handleNextMonth}
        onGoToday={handleGoToday}
        onSubjectFilterChange={setEffectiveSubjectFilter}
        onFilterTypeChange={setFilterType}
        onOpenNewEvent={handleOpenNewEvent}
        onOpenSubscribe={() => setIsSubscribeModalOpen(true)}
      />

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] xl:grid-cols-[1fr_400px] gap-6 items-start">
        <div className="flex flex-col gap-2.5 min-w-0">
          <div className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[2px] overflow-hidden">
            <div className="grid grid-cols-7 bg-[var(--bg-inset)] border-b border-[var(--rule-medium)]">
              {WEEKDAYS.map((day, idx) => (
                <div
                  key={day}
                  className={`font-mono-tabular text-xs font-bold py-2 text-center border-r last:border-r-0 border-[var(--rule-hairline)] ${
                    idx >= 5 ? 'text-[var(--ink-muted)]' : 'text-[var(--ink-primary)]'
                  }`}
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 divide-x divide-y divide-[var(--rule-hairline)]">
              {calendarCells.map((cell) => {
                const dayEvents = eventsByDate[cell.dateStr];
                const dayAbsencesInfo = !isAbsencesLoading
                  ? absencesInfoByDate[cell.dateStr]
                  : undefined;
                const draggingEventIdInCell =
                  draggedEvent && dayEvents?.some((ev) => ev.id === draggedEvent.id)
                    ? draggedEvent.id
                    : null;

                return (
                  <CalendarDayCell
                    key={cell.key}
                    cell={cell}
                    dayEvents={dayEvents}
                    dayAbsencesInfo={dayAbsencesInfo}
                    isSelected={cell.dateStr === selectedDateStr}
                    isToday={cell.dateStr === todayStr}
                    isDragOver={
                      dragOverDateStr === cell.dateStr && draggedEvent?.date !== cell.dateStr
                    }
                    draggingEventIdInCell={draggingEventIdInCell}
                    isAdmin={isAdmin}
                    isLoading={isLoading}
                    onSelectDate={setSelectedDateStr}
                    onQuickAddEvent={handleQuickAddEvent}
                    onDragStartEvent={handleDragStartEvent}
                    onDragEndEvent={handleDragEndEvent}
                    onDragOverCell={handleDragOverCell}
                    onDragLeaveCell={handleDragLeaveCell}
                    onDropOnCell={handleDropOnCell}
                  />
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--ink-secondary)] px-0.5">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-[1px] bg-[var(--sig-danger)]" aria-hidden="true" />
              <span>Fiesta laboral</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-[1px] bg-[var(--sig-warn)]" aria-hidden="true" />
              <span>Día no lectivo</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-[1px] bg-[var(--sig-ok)]" aria-hidden="true" />
              <span>Vacaciones escolares</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-[1px] bg-[var(--sig-active)]" aria-hidden="true" />
              <span>Inicio / Fin curso (9 sep – 17 jun)</span>
            </span>
          </div>
        </div>

        <CalendarDaySidebar
          month={month}
          selectedDateStr={selectedDateStr}
          selectedDayEvents={selectedDayEvents}
          selectedDayAbsences={selectedDayAbsences}
          selectedDayAbsenceHours={selectedDayAbsenceHours}
          monthSummary={monthEventsBase}
          monthAbsenceTotalHours={monthAbsenceSummary.totalHours}
          monthFilteredCount={monthFilteredEvents.length}
          monthAbsenceCount={monthAbsenceSummary.count}
          directListItems={directListItems}
          absenceListItems={absenceListItems}
          totalFilteredEventsCount={filteredSortedAll.length}
          totalFilteredAbsencesCount={sortedAllAbsences.length}
          upcomingCount={upcomingList.length}
          filterType={filterType}
          isFiltered={isFiltered}
          isAdmin={isAdmin}
          isSignedIn={isSignedIn}
          isLoading={isLoading}
          isAbsencesLoading={isAbsencesLoading}
          draggedEventId={draggedEvent?.id ?? null}
          onFilterTypeChange={setFilterType}
          onJumpToDate={handleJumpToDate}
          onOpenNewEvent={handleOpenNewEvent}
          onOpenEditEvent={handleOpenEditEvent}
          onOpenAddAbsence={onOpenAddAbsence}
          onDeleteEvent={handleDeleteEvent}
          onToggleEvent={handleToggleEvent}
          onDeleteAbsence={handleDeleteAbsence}
          onDragStartEvent={handleDragStartEvent}
          onDragEndEvent={handleDragEndEvent}
        />
      </div>

      {isModalOpen && (
        <AddEventModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setEditingEvent(null);
          }}
          onEventAdded={onRefresh}
          defaultDate={selectedDateStr}
          isAdmin={isAdmin}
          eventToEdit={editingEvent}
        />
      )}

      {isSubscribeModalOpen && (
        <CalendarSubscribeModal
          isOpen={isSubscribeModalOpen}
          onClose={() => setIsSubscribeModalOpen(false)}
          defaultSubject={effectiveSubjectFilter}
        />
      )}
    </div>
  );
}
