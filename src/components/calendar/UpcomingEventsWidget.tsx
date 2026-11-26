'use client';

import React, { useState, useRef, useEffect, useCallback, memo } from 'react';
import { AcademicEvent } from '@/types/calendar';
import { SUBJECT_MAP } from '@/data/scheduleData';
import {
  Calendar,
  Clock,
  Plus,
  CheckCircle2,
  Pencil,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import AddEventModal from './AddEventModal';
import { toggleEventCompleteAction } from '@/app/actions/calendar';

interface UpcomingEventsWidgetProps {
  events: AcademicEvent[];
  onRefresh?: () => void;
  isAdmin?: boolean;
  isLoading?: boolean;
}

function getDaysLeftLabel(dateStr: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [year, month, day] = dateStr.split('-').map(Number);
  const target = new Date(year, month - 1, day);

  const diffMs = target.getTime() - today.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return { label: 'Pasado', tone: 'text-[var(--ink-muted)] border-[var(--rule-hairline)]' };
  if (diffDays === 0) return { label: 'HOY', tone: 'bg-[var(--sig-danger-bg)] text-[var(--sig-danger)] border-[rgba(248,113,113,0.45)]' };
  if (diffDays === 1) return { label: 'Mañana', tone: 'bg-[var(--sig-warn-bg)] text-[var(--sig-warn)] border-[rgba(245,158,11,0.45)]' };
  if (diffDays <= 3) return { label: `En ${diffDays}d`, tone: 'bg-[var(--sig-event-bg)] text-[var(--sig-event)] border-[rgba(251,191,36,0.35)]' };
  return { label: `En ${diffDays}d`, tone: 'text-[var(--ink-secondary)] border-[var(--rule-medium)]' };
}

function getTypeLabel(type: AcademicEvent['type']) {
  switch (type) {
    case 'exam':
      return 'EXAMEN';
    case 'assignment':
      return 'TAREA';
    case 'project':
      return 'PROYECTO';
    case 'reminder':
      return 'AVISO';
  }
}

function UpcomingEventsWidgetComponent({
  events,
  onRefresh,
  isAdmin = false,
  isLoading = false,
}: UpcomingEventsWidgetProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<AcademicEvent | null>(null);

  // Estado y refs del slider horizontal arrastrable con cursor
  const sliderRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const dragStateRef = useRef({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    didDrag: false,
  });

  const updateScrollButtons = useCallback(() => {
    const el = sliderRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    window.addEventListener('resize', updateScrollButtons);
    return () => window.removeEventListener('resize', updateScrollButtons);
  }, [events.length, updateScrollButtons]);

  // Permitir desplazar el slider horizontalmente con la rueda del ratón
  useEffect(() => {
    const el = sliderRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [events.length, isLoading]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = sliderRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    // No capturar arrastre si el clic empieza sobre un botón de edición
    if ((e.target as HTMLElement).closest('button')) return;

    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      didDrag: false,
    };
    setIsDragging(true);
    el.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) return;
    const el = sliderRef.current;
    if (!el) return;
    const delta = e.clientX - dragStateRef.current.startX;
    if (Math.abs(delta) > 5) {
      dragStateRef.current.didDrag = true;
    }
    el.scrollLeft = dragStateRef.current.startScrollLeft - delta;
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) return;
    dragStateRef.current.active = false;
    setIsDragging(false);
    const el = sliderRef.current;
    if (el && el.hasPointerCapture(e.pointerId)) {
      el.releasePointerCapture(e.pointerId);
    }
    // Restablecer didDrag después de que pase el evento click
    setTimeout(() => {
      dragStateRef.current.didDrag = false;
    }, 0);
  };

  const scrollByStep = (direction: -1 | 1) => {
    const el = sliderRef.current;
    if (!el) return;
    const step = Math.max(240, Math.floor(el.clientWidth * 0.7));
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  const handleToggleComplete = async (id: string) => {
    if (dragStateRef.current.didDrag) return;
    await toggleEventCompleteAction(id);
    if (onRefresh) onRefresh();
  };

  const hasOverflow = canScrollLeft || canScrollRight;

  return (
    <section
      aria-label="Agenda compartida de exámenes y entregas"
      className="w-full bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[4px] px-3.5 py-2"
    >
      {isLoading ? (
        <div className="flex flex-col gap-2" aria-busy="true">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="tech-skeleton h-4 w-20 block" />
              <span className="tech-skeleton h-3.5 w-44 block" />
            </div>
            <span className="tech-skeleton h-6 w-32 block" />
          </div>
          <div className="flex gap-2 overflow-hidden">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="flex-[0_0_84%] sm:flex-[0_0_calc((100%-8px)/2)] md:flex-[0_0_calc((100%-16px)/3)] px-3 py-2 rounded-[3px] bg-[var(--bg-elevated)] border border-[var(--rule-hairline)] flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="tech-skeleton h-4 w-20 block" />
                  <span className="tech-skeleton h-4 w-12 block" />
                </div>
                <span className="tech-skeleton h-4 w-4/5 block" />
                <span className="tech-skeleton h-3 w-24 block" />
              </div>
            ))}
          </div>
        </div>
      ) : events.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="font-mono-tabular text-[10px] tracking-[0.08em] uppercase px-2 py-0.5 rounded-[2px] bg-[var(--bg-inset)] border border-[var(--rule-medium)] text-[var(--ink-muted)]">
              AGENDA DM2A
            </span>
            <span className="inline-flex items-center gap-1.5 text-[var(--sig-active)] font-semibold">
              <CheckCircle2 size={14} />
              ¡Todo al día!
            </span>
            <span className="text-[var(--ink-secondary)]">
              Sin exámenes ni entregas pendientes.
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingEvent(null);
              setIsModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--rule-medium)] hover:border-[var(--sig-active)] text-[11px] font-medium text-[var(--ink-primary)] transition-colors cursor-pointer"
          >
            <Plus size={12} /> Añadir Examen / Tarea
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="font-mono-tabular text-[10px] tracking-[0.08em] uppercase px-2 py-0.5 rounded-[2px] bg-[var(--sig-event-bg)] border border-[rgba(251,191,36,0.35)] text-[var(--sig-event)] font-semibold">
                AGENDA DM2A
              </span>
              <span className="text-xs font-medium text-[var(--ink-primary)]">
                Esta y próxima semana / próximos ({events.length})
              </span>
              {hasOverflow && (
                <span className="hidden sm:inline font-mono-tabular text-[10px] text-[var(--ink-muted)]">
                  · arrastra para ver más
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {hasOverflow && (
                <div className="inline-flex items-center bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[3px] p-0.5 mr-1">
                  <button
                    type="button"
                    onClick={() => scrollByStep(-1)}
                    disabled={!canScrollLeft}
                    aria-label="Desplazar eventos a la izquierda"
                    className="p-1 rounded-[2px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-25 cursor-pointer disabled:cursor-default transition-colors"
                  >
                    <ChevronLeft size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollByStep(1)}
                    disabled={!canScrollRight}
                    aria-label="Desplazar eventos a la derecha"
                    className="p-1 rounded-[2px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-25 cursor-pointer disabled:cursor-default transition-colors"
                  >
                    <ChevronRight size={13} />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setEditingEvent(null);
                  setIsModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[3px] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--rule-medium)] hover:border-[var(--sig-active)] text-[11px] font-medium text-[var(--ink-primary)] transition-colors cursor-pointer"
              >
                <Plus size={12} /> Añadir Examen / Tarea
              </button>
            </div>
          </div>

          {/* Slider horizontal en una sola fila (arrastrable con cursor) */}
          <div className="relative">
            <div
              ref={sliderRef}
              onScroll={updateScrollButtons}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerEnd}
              onPointerCancel={handlePointerEnd}
              className={`no-scrollbar flex flex-nowrap gap-2 overflow-x-auto select-none ${
                hasOverflow
                  ? isDragging
                    ? 'cursor-grabbing'
                    : 'cursor-grab'
                  : ''
              }`}
            >
              {events.map((ev) => {
                const daysInfo = getDaysLeftLabel(ev.date);
                const typeLabel = getTypeLabel(ev.type);
                const subject = ev.subjectId !== 'general' ? SUBJECT_MAP[ev.subjectId] : null;

                return (
                  <div
                    key={ev.id}
                    onClick={() => isAdmin && handleToggleComplete(ev.id)}
                    className={`
                      flex-[0_0_84%] sm:flex-[0_0_calc((100%-8px)/2)] md:flex-[0_0_calc((100%-16px)/3)] min-w-[230px]
                      px-3 py-2 rounded-[3px] bg-[var(--bg-elevated)] border border-[var(--rule-hairline)] flex flex-col justify-between gap-1 transition-colors
                      ${isAdmin && !isDragging ? 'hover:border-[var(--rule-strong)] hover:bg-[var(--bg-hover)]' : ''}
                      ${ev.completed ? 'opacity-45' : 'opacity-100'}
                    `}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-mono-tabular text-[10px] font-semibold px-1.5 py-0.5 rounded-[2px] bg-[var(--sig-event-bg)] text-[var(--sig-event)] border border-[rgba(251,191,36,0.3)]">
                          {typeLabel}
                        </span>
                        <span className="font-mono-tabular text-[10.5px] text-[var(--ink-secondary)] truncate">
                          {subject ? subject.code : 'GENERAL'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`font-mono-tabular text-[10px] font-semibold px-1.5 py-0.5 rounded-[2px] border ${daysInfo.tone}`}
                        >
                          {daysInfo.label}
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
                            title="Editar tarea o examen"
                          >
                            <Pencil size={12} />
                          </button>
                        )}
                      </div>
                    </div>

                    <div
                      className={`text-xs font-medium text-[var(--ink-primary)] leading-snug truncate ${
                        ev.completed ? 'line-through' : ''
                      }`}
                      title={ev.title}
                    >
                      {ev.title}
                    </div>

                    <div className="flex items-center gap-3 font-mono-tabular text-[10.5px] text-[var(--ink-muted)]">
                      <span className="inline-flex items-center gap-1">
                        <Calendar size={11} /> {ev.date}
                      </span>
                      {ev.time && (
                        <span className="inline-flex items-center gap-1">
                          <Clock size={11} /> {ev.time}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {canScrollRight && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 right-0 bottom-0 w-8 bg-gradient-to-l from-[var(--bg-panel)] to-transparent"
              />
            )}
          </div>
        </div>
      )}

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
    </section>
  );
}

export default memo(UpcomingEventsWidgetComponent);
