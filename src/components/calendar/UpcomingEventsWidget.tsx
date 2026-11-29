'use client';

import React, { useState, useMemo, memo, useRef, useEffect } from 'react';
import { AcademicEvent } from '@/types/calendar';
import { SubjectId } from '@/types/schedule';
import { SUBJECT_MAP } from '@/data/scheduleData';
import {
  Plus,
  Pencil,
  ChevronLeft,
  ChevronRight,
  Calendar,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { toast } from 'sonner';
import { toggleEventCompleteAction } from '@/app/actions/calendar';
import { compareAcademicEventsChronologically } from '@/lib/calendarUtils';

const loadAddEventModal = () => import('./AddEventModal');
const AddEventModal = dynamic(loadAddEventModal);

interface UpcomingEventsWidgetProps {
  events: AcademicEvent[];
  allEvents?: AcademicEvent[];
  activeFilter?: 'all' | SubjectId;
  onOpenCalendar?: () => void;
  onRefresh?: () => void;
  isAdmin?: boolean;
  isLoading?: boolean;
}

function formatShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
}

function getRelativeLabel(dateStr: string): { label: string; tone: string } {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [y, m, d] = dateStr.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const diffDays = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return { label: 'Pasado', tone: 'text-[var(--ink-muted)]' };
  if (diffDays === 0) return { label: 'Hoy', tone: 'text-[var(--sig-danger)] font-bold' };
  if (diffDays === 1) return { label: 'Mañana', tone: 'text-[var(--sig-warn)] font-bold' };
  if (diffDays <= 4) return { label: `En ${diffDays}d`, tone: 'text-[var(--sig-event)] font-semibold' };
  return { label: `En ${diffDays}d`, tone: 'text-[var(--ink-secondary)]' };
}

function getTypeText(type: AcademicEvent['type']): { label: string; dot: string } {
  switch (type) {
    case 'exam':
      return { label: 'Examen', dot: 'bg-[var(--sig-danger)]' };
    case 'assignment':
      return { label: 'Tarea', dot: 'bg-[var(--sig-task)]' };
    case 'project':
      return { label: 'Proyecto', dot: 'bg-[var(--sig-event)]' };
    case 'reminder':
      return { label: 'Aviso', dot: 'bg-[var(--sig-ok)]' };
  }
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
  const [editingEvent, setEditingEvent] = useState<AcademicEvent | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const togglingIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (isAdmin) {
      void loadAddEventModal();
    }
  }, [isAdmin]);

  const visibleEvents = useMemo(() => {
    if (activeFilter === 'all') return events;
    const pool = allEvents && allEvents.length > 0 ? allEvents : events;
    const today = new Date();
    const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
      today.getDate()
    ).padStart(2, '0')}`;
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

  const handleToggleComplete = async (id: string) => {
    if (togglingIdsRef.current.has(id)) return;
    togglingIdsRef.current.add(id);
    try {
      const res = await toggleEventCompleteAction(id);
      if (!res.success) {
        toast.error('Error al actualizar estado', { description: res.error });
        return;
      }
      if (onRefresh) onRefresh();
    } finally {
      togglingIdsRef.current.delete(id);
    }
  };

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
                ({visibleEvents.length}{activeModCode ? ` en ${activeModCode}` : ''})
              </span>
            </div>

            <div className="flex items-center gap-2">
              {hasOverflow && (
                <div className="inline-flex items-center border border-[var(--rule-medium)] bg-[var(--bg-panel)] rounded-[2px] p-0.5">
                  <button
                    type="button"
                    onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
                    disabled={currentPage === 0}
                    aria-label="Eventos anteriores"
                    className="p-1 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-30 cursor-pointer disabled:cursor-default transition-colors"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPageIndex((p) => Math.min(maxPage, p + 1))}
                    disabled={currentPage >= maxPage}
                    aria-label="Siguientes eventos"
                    className="p-1 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-30 cursor-pointer disabled:cursor-default transition-colors"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              )}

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

          <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--rule-medium)] border-y border-[var(--rule-hairline)] bg-[var(--bg-panel)]">
            {pagedEvents.map((ev) => {
              const rel = getRelativeLabel(ev.date);
              const typeInfo = getTypeText(ev.type);
              const subject = ev.subjectId !== 'general' ? SUBJECT_MAP[ev.subjectId] : null;

              return (
                <div
                  key={ev.id}
                  onClick={() => isAdmin && handleToggleComplete(ev.id)}
                  className={`px-3.5 py-2.5 flex flex-col justify-between gap-1 transition-colors duration-100 ${
                    isAdmin ? 'hover:bg-[var(--bg-elevated)] cursor-pointer' : ''
                  } ${ev.completed ? 'opacity-65' : 'opacity-100'}`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${typeInfo.dot}`} aria-hidden="true" />
                      <span className="font-semibold text-[var(--ink-secondary)]">
                        {typeInfo.label}
                      </span>
                      <span className="text-[var(--ink-muted)]" aria-hidden="true">·</span>
                      <span className="font-mono-tabular font-bold text-[var(--ink-primary)] truncate">
                        {subject ? subject.code : 'DM2A'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className={`font-mono-tabular text-[11.5px] ${rel.tone}`}>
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
    </section>
  );
}

export default memo(UpcomingEventsWidgetComponent);
