'use client';

import React, { useState, useMemo, memo, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { Plus, Pencil, ChevronLeft, ChevronRight, Calendar, CalendarPlus } from 'lucide-react';
import { AcademicEvent } from '@/types/calendar';
import { SubjectId } from '@/types/schedule';
import { SUBJECT_MAP } from '@/data/scheduleData';
import {
  EVENT_TYPE_META,
  compareAcademicEventsChronologically,
  formatShortDate,
  getLocalTodayIso,
  getRelativeDayLabel,
} from '@/lib/calendarUtils';

const loadAddEventModal = () => import('./AddEventModal');
const AddEventModal = dynamic(loadAddEventModal);
const CalendarSubscribeModal = dynamic(() => import('./CalendarSubscribeModal'));

interface UpcomingEventsWidgetProps {
  events: AcademicEvent[];
  allEvents?: AcademicEvent[];
  activeFilter?: 'all' | SubjectId;
  onOpenCalendar?: () => void;
  onRefresh?: () => void;
  isAdmin?: boolean;
  isLoading?: boolean;
}

function UpcomingEventsWidgetComponent({
  events,
  allEvents,
  activeFilter = 'all',
  onOpenCalendar,
  onRefresh,
  isAdmin = false,
  isLoading = false,
}: UpcomingEventsWidgetProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubscribeOpen, setIsSubscribeOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<AcademicEvent | null>(null);
  const [pageState, setPageState] = useState<{
    filter: 'all' | SubjectId;
    page: number;
  }>({ filter: activeFilter, page: 0 });

  useEffect(() => {
    if (isAdmin) {
      void loadAddEventModal();
    }
  }, [isAdmin]);

  const pageIndex = pageState.filter === activeFilter ? pageState.page : 0;

  const visibleEvents = useMemo(() => {
    if (activeFilter === 'all') return events;
    const pool = allEvents && allEvents.length > 0 ? allEvents : events;
    const todayIso = getLocalTodayIso();
    return pool
      .filter((ev) => !ev.completed && ev.date >= todayIso && ev.subjectId === activeFilter)
      .sort(compareAcademicEventsChronologically)
      .slice(0, 6);
  }, [activeFilter, events, allEvents]);

  const pageSize = 3;
  const maxPage = Math.max(0, Math.ceil(visibleEvents.length / pageSize) - 1);
  const currentPage = Math.min(pageIndex, maxPage);
  const pagedEvents = visibleEvents.slice(
    currentPage * pageSize,
    currentPage * pageSize + pageSize
  );
  const hasOverflow = visibleEvents.length > pageSize;

  const gridColsClass =
    pagedEvents.length === 1
      ? 'grid-cols-1'
      : pagedEvents.length === 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : 'grid-cols-1 sm:grid-cols-3';

  const activeModCode = activeFilter !== 'all' ? SUBJECT_MAP[activeFilter]?.code : null;

  return (
    <section
      aria-label="Agenda de próximos exámenes y entregas"
      className="w-full pt-3 border-t border-[var(--rule-medium)]"
    >
      {isLoading ? (
        <div className="py-1 flex items-center justify-between gap-3" aria-busy="true">
          <span className="tech-skeleton h-4 w-56 block" />
          <span className="tech-skeleton h-7 w-32 block" />
        </div>
      ) : visibleEvents.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-[var(--ink-secondary)]">
            <span className="font-bold text-[var(--ink-primary)]">
              Próximas entregas y exámenes
            </span>
            <span className="text-[var(--ink-muted)]" aria-hidden="true">·</span>
            <span className="text-[var(--ink-muted)]">
              {activeModCode
                ? `Sin fechas pendientes en ${activeModCode}.`
                : 'Sin exámenes ni entregas pendientes.'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsSubscribeOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)] transition-colors duration-100 cursor-pointer"
            >
              <CalendarPlus size={13} /> Suscribir (.ics)
            </button>
            {onOpenCalendar && (
              <button
                type="button"
                onClick={onOpenCalendar}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)] transition-colors duration-100 cursor-pointer"
              >
                <Calendar size={13} /> Ver calendario
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setEditingEvent(null);
                setIsModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] bg-[var(--bg-panel)] hover:bg-[var(--bg-elevated)] border border-[var(--rule-medium)] hover:border-[var(--rule-strong)] text-xs font-semibold text-[var(--ink-primary)] transition-colors duration-100 cursor-pointer"
            >
              <Plus size={13} /> Añadir examen o tarea
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <h3 className="text-sm font-bold text-[var(--ink-primary)] m-0">
                Próximas entregas y exámenes
              </h3>
              <span className="font-mono-tabular text-xs text-[var(--ink-muted)]">
                ({visibleEvents.length}
                {activeModCode ? ` en ${activeModCode}` : ''})
              </span>
            </div>

            <div className="flex items-center gap-2">
              {hasOverflow && (
                <div className="inline-flex items-center border border-[var(--rule-medium)] bg-[var(--bg-panel)] rounded-[2px] p-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      setPageState({
                        filter: activeFilter,
                        page: Math.max(0, currentPage - 1),
                      })
                    }
                    disabled={currentPage === 0}
                    aria-label="Eventos anteriores"
                    className="p-1 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-30 cursor-pointer disabled:cursor-default transition-colors"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPageState({
                        filter: activeFilter,
                        page: Math.min(maxPage, currentPage + 1),
                      })
                    }
                    disabled={currentPage >= maxPage}
                    aria-label="Siguientes eventos"
                    className="p-1 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-30 cursor-pointer disabled:cursor-default transition-colors"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setIsSubscribeOpen(true)}
                title="Suscribirse al calendario en iPhone o Google Calendar"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] bg-[var(--bg-panel)] hover:bg-[var(--bg-elevated)] border border-[var(--rule-medium)] hover:border-[var(--rule-strong)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors duration-100 cursor-pointer"
              >
                <CalendarPlus size={13} /> Suscribir (.ics)
              </button>

              {onOpenCalendar && (
                <button
                  type="button"
                  onClick={onOpenCalendar}
                  className="text-xs font-semibold text-[var(--sig-active)] hover:underline cursor-pointer"
                >
                  Abrir calendario
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setEditingEvent(null);
                  setIsModalOpen(true);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] bg-[var(--bg-panel)] hover:bg-[var(--bg-elevated)] border border-[var(--rule-medium)] hover:border-[var(--rule-strong)] text-xs font-semibold text-[var(--ink-primary)] transition-colors duration-100 cursor-pointer"
              >
                <Plus size={13} /> Añadir
              </button>
            </div>
          </div>

          <div
            className={`grid ${gridColsClass} divide-y sm:divide-y-0 sm:divide-x divide-[var(--rule-medium)] border-y border-[var(--rule-hairline)] bg-[var(--bg-panel)]`}
          >
            {pagedEvents.map((ev) => {
              const rel = getRelativeDayLabel(ev.date, 'widget');
              const typeInfo = EVENT_TYPE_META[ev.type];
              const subject = ev.subjectId !== 'general' ? SUBJECT_MAP[ev.subjectId] : null;

              return (
                <div
                  key={ev.id}
                  className={`px-3.5 py-2.5 flex flex-col justify-between gap-1 transition-colors duration-100 ${
                    ev.completed ? 'opacity-65' : 'opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${typeInfo.dot}`}
                        aria-hidden="true"
                      />
                      <span className="font-semibold text-[var(--ink-secondary)]">
                        {typeInfo.label}
                      </span>
                      <span className="text-[var(--ink-muted)]" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono-tabular font-bold text-[var(--ink-primary)] truncate">
                        {subject ? subject.code : 'DM2A'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className={`font-mono-tabular text-[11.5px] ${rel.cls}`}>
                        {rel.label}
                      </span>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingEvent(ev);
                            setIsModalOpen(true);
                          }}
                          className="p-0.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                          title="Editar evento"
                        >
                          <Pencil size={12} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="text-[13.5px] font-semibold text-[var(--ink-primary)] leading-snug line-clamp-2">
                    {ev.title}
                  </div>

                  <div className="font-mono-tabular text-[11.5px] text-[var(--ink-muted)]">
                    {formatShortDate(ev.date)}
                    {ev.time ? ` · ${ev.time}` : ''}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {isModalOpen && (
        <AddEventModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setEditingEvent(null);
          }}
          onEventAdded={onRefresh}
          isAdmin={isAdmin}
          eventToEdit={editingEvent}
        />
      )}

      {isSubscribeOpen && (
        <CalendarSubscribeModal
          isOpen={isSubscribeOpen}
          onClose={() => setIsSubscribeOpen(false)}
          defaultSubject={activeFilter}
        />
      )}
    </section>
  );
}

export default memo(UpcomingEventsWidgetComponent);
