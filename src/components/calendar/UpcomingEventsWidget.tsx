'use client';

import React, { useState, memo } from 'react';
import { AcademicEvent } from '@/types/calendar';
import { SUBJECT_MAP } from '@/data/scheduleData';
import { Calendar, Clock, Plus, CheckCircle2, Pencil } from 'lucide-react';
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

  const handleToggleComplete = async (id: string) => {
    await toggleEventCompleteAction(id);
    if (onRefresh) onRefresh();
  };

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
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="px-3 py-2 rounded-[3px] bg-[var(--bg-elevated)] border border-[var(--rule-hairline)] flex flex-col gap-1.5"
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
                Próximos exámenes y entregas ({events.length})
              </span>
            </div>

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

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
            {events.map((ev) => {
              const daysInfo = getDaysLeftLabel(ev.date);
              const typeLabel = getTypeLabel(ev.type);
              const subject = ev.subjectId !== 'general' ? SUBJECT_MAP[ev.subjectId] : null;

              return (
                <div
                  key={ev.id}
                  onClick={() => isAdmin && handleToggleComplete(ev.id)}
                  className={`
                    px-3 py-2 rounded-[3px] bg-[var(--bg-elevated)] border border-[var(--rule-hairline)] flex flex-col justify-between gap-1 transition-colors
                    ${isAdmin ? 'cursor-pointer hover:border-[var(--rule-strong)] hover:bg-[var(--bg-hover)]' : ''}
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
