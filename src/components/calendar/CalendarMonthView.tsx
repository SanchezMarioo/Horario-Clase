'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { AcademicEvent, CalendarEventType } from '@/types/calendar';
import { SUBJECT_MAP } from '@/data/scheduleData';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Clock,
  Trash2,
  Calendar as CalendarIcon,
  Star,
  User,
  Pencil,
  Check,
  ArrowUpRight,
} from 'lucide-react';
import AddEventModal from './AddEventModal';
import {
  deleteEventAction,
  moveEventDateAction,
  toggleEventCompleteAction,
} from '@/app/actions/calendar';
import { toast } from 'sonner';

interface CalendarMonthViewProps {
  events: AcademicEvent[];
  onRefresh?: () => void;
  isAdmin?: boolean;
  isLoading?: boolean;
}

const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

function formatLocalDate(y: number, m: number, d: number): string {
  const dt = new Date(y, m, d);
  const actualY = dt.getFullYear();
  const actualM = String(dt.getMonth() + 1).padStart(2, '0');
  const actualD = String(dt.getDate()).padStart(2, '0');
  return `${actualY}-${actualM}-${actualD}`;
}

function getTodayStr(): string {
  const now = new Date();
  return formatLocalDate(now.getFullYear(), now.getMonth(), now.getDate());
}

function formatReadableDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

function getRelativeDayBadge(dateStr: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [y, m, d] = dateStr.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const diffDays = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    return {
      label: 'HOY',
      cls: 'bg-[var(--sig-active)] text-[#05140e] border-[var(--sig-active)] font-bold',
    };
  }
  if (diffDays === 1) {
    return {
      label: 'Mañana',
      cls: 'bg-[var(--sig-warn-bg)] text-[var(--sig-warn)] border-[rgba(245,158,11,0.4)]',
    };
  }
  if (diffDays > 1 && diffDays <= 7) {
    return {
      label: `En ${diffDays} días`,
      cls: 'bg-[var(--sig-event-bg)] text-[var(--sig-event)] border-[rgba(251,191,36,0.35)]',
    };
  }
  if (diffDays > 7) {
    return {
      label: `En ${diffDays} días`,
      cls: 'bg-[var(--bg-inset)] text-[var(--ink-secondary)] border-[var(--rule-medium)]',
    };
  }
  return {
    label: `Hace ${Math.abs(diffDays)}d`,
    cls: 'bg-[var(--bg-inset)] text-[var(--ink-muted)] border-[var(--rule-hairline)]',
  };
}

function getEventTypeMeta(type: CalendarEventType) {
  switch (type) {
    case 'exam':
      return {
        label: 'Examen',
        short: 'EXA',
        dot: 'bg-[#f87171]',
        bar: 'bg-[#f87171]',
        badge: 'bg-[rgba(248,113,113,0.14)] text-[#fca5a5] border-[rgba(248,113,113,0.38)]',
      };
    case 'assignment':
      return {
        label: 'Tarea',
        short: 'TAR',
        dot: 'bg-[#38bdf8]',
        bar: 'bg-[#38bdf8]',
        badge: 'bg-[rgba(56,189,248,0.14)] text-[#7dd3fc] border-[rgba(56,189,248,0.38)]',
      };
    case 'project':
      return {
        label: 'Proyecto',
        short: 'PRY',
        dot: 'bg-[#fbbf24]',
        bar: 'bg-[#fbbf24]',
        badge: 'bg-[rgba(251,191,36,0.14)] text-[#fde68a] border-[rgba(251,191,36,0.38)]',
      };
    case 'reminder':
      return {
        label: 'Aviso',
        short: 'AVI',
        dot: 'bg-[var(--sig-active)]',
        bar: 'bg-[var(--sig-active)]',
        badge: 'bg-[var(--sig-active-bg)] text-[var(--sig-active)] border-[rgba(52,211,153,0.38)]',
      };
  }
}

export default function CalendarMonthView({
  events,
  onRefresh,
  isAdmin = false,
  isLoading = false,
}: CalendarMonthViewProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDateStr, setSelectedDateStr] = useState<string>(getTodayStr());
  const [filterType, setFilterType] = useState<'all' | CalendarEventType>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<AcademicEvent | null>(null);
  const [draggedEvent, setDraggedEvent] = useState<AcademicEvent | null>(null);
  const [dragOverDateStr, setDragOverDateStr] = useState<string | null>(null);
  const [localEvents, setLocalEvents] = useState<AcademicEvent[]>(events);

  useEffect(() => {
    setLocalEvents(events);
  }, [events]);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const todayStr = getTodayStr();

  const handlePrevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const handleNextMonth = () => setCurrentDate(new Date(year, month + 1, 1));
  const handleGoToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setSelectedDateStr(getTodayStr());
  };

  const handleJumpToDate = (dateStr: string) => {
    const [y, m] = dateStr.split('-').map(Number);
    setCurrentDate(new Date(y, m - 1, 1));
    setSelectedDateStr(dateStr);
  };

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);

    let startDayIndex = firstDayOfMonth.getDay() - 1;
    if (startDayIndex === -1) startDayIndex = 6;

    const daysInMonth = lastDayOfMonth.getDate();
    const prevMonthLastDay = new Date(year, month, 0).getDate();

    const cells: {
      key: string;
      dateStr: string;
      dayNumber: number;
      isCurrentMonth: boolean;
    }[] = [];

    for (let i = startDayIndex - 1; i >= 0; i--) {
      const d = prevMonthLastDay - i;
      const dateStr = formatLocalDate(year, month - 1, d);
      cells.push({ key: `prev-${dateStr}`, dateStr, dayNumber: d, isCurrentMonth: false });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = formatLocalDate(year, month, d);
      cells.push({ key: `curr-${dateStr}`, dateStr, dayNumber: d, isCurrentMonth: true });
    }

    const totalCellsNeeded = cells.length > 35 ? 42 : 35;
    const remainingCells = totalCellsNeeded - cells.length;
    for (let d = 1; d <= remainingCells; d++) {
      const dateStr = formatLocalDate(year, month + 1, d);
      cells.push({ key: `next-${dateStr}`, dateStr, dayNumber: d, isCurrentMonth: false });
    }

    return cells;
  }, [year, month]);

  const eventsByDate = useMemo(() => {
    const map: Record<string, AcademicEvent[]> = {};
    for (const ev of localEvents) {
      if (filterType !== 'all' && ev.type !== filterType) continue;
      if (!map[ev.date]) map[ev.date] = [];
      map[ev.date].push(ev);
    }
    return map;
  }, [localEvents, filterType]);

  const selectedDayEvents = useMemo(
    () => eventsByDate[selectedDateStr] || [],
    [eventsByDate, selectedDateStr]
  );

  // Resumen del mes visible y próximos eventos para cuando el día seleccionado está libre
  const monthSummary = useMemo(() => {
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}-`;
    const inMonth = localEvents.filter((e) => e.date.startsWith(prefix));
    return {
      total: inMonth.length,
      exams: inMonth.filter((e) => e.type === 'exam').length,
      assignments: inMonth.filter((e) => e.type === 'assignment').length,
      projects: inMonth.filter((e) => e.type === 'project').length,
    };
  }, [localEvents, year, month]);

  const upcomingList = useMemo(() => {
    return localEvents
      .filter((e) => e.date >= todayStr && !e.completed)
      .filter((e) => filterType === 'all' || e.type === filterType)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 5);
  }, [localEvents, todayStr, filterType]);

  const handleDelete = (id: string, title: string) => {
    toast(`¿Eliminar "${title}"?`, {
      description: 'Esta acción no se puede deshacer.',
      action: {
        label: 'Eliminar',
        onClick: async () => {
          const previous = localEvents;
          setLocalEvents((prev) => prev.filter((e) => e.id !== id));
          const res = await deleteEventAction(id);
          if (!res.success) {
            setLocalEvents(previous);
            toast.error('Error al eliminar', { description: res.error });
            return;
          }
          toast.success('Evento eliminado correctamente');
          if (onRefresh) onRefresh();
        },
      },
      cancel: { label: 'Cancelar', onClick: () => {} },
    });
  };

  const handleToggle = async (id: string) => {
    const previous = localEvents;
    setLocalEvents((prev) =>
      prev.map((e) => (e.id === id ? { ...e, completed: !e.completed } : e))
    );
    const res = await toggleEventCompleteAction(id);
    if (!res.success) {
      setLocalEvents(previous);
      toast.error('Error al actualizar estado', { description: res.error });
      return;
    }
    toast.success(res.data ? 'Marcado como completado' : 'Marcado como pendiente');
    if (onRefresh) onRefresh();
  };

  const handleMoveEvent = async (ev: AcademicEvent, targetDateStr: string) => {
    if (ev.date === targetDateStr) return;
    const previousDate = ev.date;

    // Actualización optimista inmediata (0 ms de espera visual y sin skeletons)
    setLocalEvents((prev) =>
      prev.map((item) => (item.id === ev.id ? { ...item, date: targetDateStr } : item))
    );
    setSelectedDateStr(targetDateStr);

    const res = await moveEventDateAction(ev.id, targetDateStr);
    if (!res.success) {
      setLocalEvents((prev) =>
        prev.map((item) => (item.id === ev.id ? { ...item, date: previousDate } : item))
      );
      setSelectedDateStr(previousDate);
      toast.error('No se pudo mover el evento', { description: res.error });
      return;
    }

    toast.success(`"${ev.title}" movido al ${targetDateStr}`, {
      action: {
        label: 'Deshacer',
        onClick: async () => {
          setLocalEvents((prev) =>
            prev.map((item) => (item.id === ev.id ? { ...item, date: previousDate } : item))
          );
          setSelectedDateStr(previousDate);
          const undoRes = await moveEventDateAction(ev.id, previousDate);
          if (undoRes.success) {
            toast.info('Movimiento deshecho');
            if (onRefresh) onRefresh();
          } else {
            setLocalEvents((prev) =>
              prev.map((item) => (item.id === ev.id ? { ...item, date: targetDateStr } : item))
            );
            setSelectedDateStr(targetDateStr);
          }
        },
      },
    });

    if (onRefresh) onRefresh();
  };

  const selectedBadge = getRelativeDayBadge(selectedDateStr);

  return (
    <div className="w-full flex flex-col gap-4">
      {/* Barra de control superior */}
      <div className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] px-4 py-3.5 sm:px-5 rounded-[4px] flex flex-wrap justify-between items-center gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[3px] p-0.5">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Mes anterior"
              className="p-1.5 rounded-[2px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Mes siguiente"
              className="p-1.5 rounded-[2px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--ink-primary)] capitalize tracking-[-0.015em]">
            {MONTH_NAMES[month]}{' '}
            <span className="font-mono-tabular text-[var(--ink-muted)] font-medium">{year}</span>
          </h2>

          <button
            type="button"
            onClick={handleGoToday}
            className="font-mono-tabular text-[11px] font-semibold px-2.5 py-1 rounded-[2px] bg-[var(--sig-active-bg)] text-[var(--sig-active)] border border-[rgba(52,211,153,0.4)] hover:bg-[rgba(52,211,153,0.22)] transition-colors cursor-pointer"
          >
            Hoy
          </button>
        </div>

        {/* Filtros por tipo + leyenda de color intencional */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: 'Todos', dot: null },
            { id: 'exam', label: 'Exámenes', dot: 'bg-[#f87171]' },
            { id: 'assignment', label: 'Tareas', dot: 'bg-[#38bdf8]' },
            { id: 'project', label: 'Proyectos', dot: 'bg-[#fbbf24]' },
          ].map((f) => {
            const active = filterType === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterType(f.id as 'all' | CalendarEventType)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-[3px] border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--sig-active-bg)] border-[var(--sig-active)] text-[var(--sig-active)] font-semibold'
                    : 'bg-[var(--bg-inset)] border-[var(--rule-hairline)] text-[var(--ink-secondary)] hover:border-[var(--rule-strong)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {f.dot && <span className={`w-2 h-2 rounded-full ${f.dot}`} aria-hidden="true" />}
                <span>{f.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              setEditingEvent(null);
              setIsModalOpen(true);
            }}
            className="ml-1 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[3px] bg-[var(--sig-active)] hover:bg-[#4adeaa] text-[#05140e] text-xs font-bold transition-colors cursor-pointer"
          >
            <Plus size={14} strokeWidth={2.5} /> Añadir Examen / Tarea
          </button>
        </div>
      </div>

      {/* Layout asimétrico: Cuadrícula mensual + Panel lateral interactivo */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] xl:grid-cols-[1fr_400px] gap-4 items-start">
        {/* Cuadrícula Mensual */}
        <div className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] p-3.5 sm:p-4 rounded-[4px]">
          <div className="grid grid-cols-7 gap-1.5 mb-2">
            {WEEKDAYS.map((day, idx) => (
              <div
                key={day}
                className={`font-mono-tabular text-[10.5px] font-semibold uppercase tracking-[0.08em] py-1.5 text-center border-b border-[var(--rule-hairline)] ${
                  idx >= 5 ? 'text-[var(--ink-muted)]' : 'text-[var(--ink-secondary)]'
                }`}
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell) => {
              const dayEvents = eventsByDate[cell.dateStr] || [];
              const isSelected = cell.dateStr === selectedDateStr;
              const isToday = cell.dateStr === todayStr;
              const isDragOver = dragOverDateStr === cell.dateStr && draggedEvent?.date !== cell.dateStr;
              const isFilteredDim = filterType !== 'all' && dayEvents.length === 0 && cell.isCurrentMonth;

              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => {
                    setSelectedDateStr(cell.dateStr);
                    setEditingEvent(null);
                    setIsModalOpen(true);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setSelectedDateStr(cell.dateStr);
                  }}
                  onDragOver={(e) => {
                    if (!isAdmin || !draggedEvent) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverDateStr !== cell.dateStr) {
                      setDragOverDateStr(cell.dateStr);
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverDateStr === cell.dateStr) {
                      setDragOverDateStr(null);
                    }
                  }}
                  onDrop={async (e) => {
                    e.preventDefault();
                    setDragOverDateStr(null);
                    if (!isAdmin || !draggedEvent) {
                      setDraggedEvent(null);
                      return;
                    }
                    const moving = draggedEvent;
                    setDraggedEvent(null);
                    await handleMoveEvent(moving, cell.dateStr);
                  }}
                  title="Clic izquierdo para añadir · Clic derecho para seleccionar · Arrastra un evento para moverlo"
                  className={`
                    min-h-[78px] sm:min-h-[90px] p-2 rounded-[3px] border text-left transition-all duration-150 cursor-pointer flex flex-col justify-between gap-1.5 select-none
                    ${
                      isDragOver
                        ? 'bg-[var(--sig-active-bg)] border-dashed border-[var(--sig-active)] ring-1 ring-inset ring-[var(--sig-active)] scale-[1.01]'
                        : isSelected
                        ? 'bg-[var(--sig-active-bg)] border-[var(--sig-active)] ring-1 ring-inset ring-[var(--sig-active)]'
                        : cell.isCurrentMonth
                        ? 'bg-[var(--bg-elevated)] border-[var(--rule-hairline)] hover:border-[var(--rule-strong)] hover:bg-[var(--bg-hover)]'
                        : 'bg-[var(--bg-inset)] border-transparent opacity-35 hover:opacity-60'
                    }
                    ${isFilteredDim && !isSelected && !isDragOver ? 'opacity-45' : ''}
                  `}
                >
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span
                      className={`font-mono-tabular text-xs font-bold leading-none px-1.5 py-1 rounded-[2px] ${
                        isToday
                          ? 'bg-[var(--sig-active)] text-[#05140e]'
                          : isSelected
                          ? 'text-[var(--sig-active)]'
                          : cell.isCurrentMonth
                          ? 'text-[var(--ink-primary)]'
                          : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {cell.dayNumber}
                    </span>

                    {dayEvents.length > 0 && (
                      <span className="font-mono-tabular text-[10px] font-semibold px-1.5 py-0.5 rounded-[2px] bg-[var(--bg-inset)] border border-[var(--rule-hairline)] text-[var(--ink-secondary)]">
                        {dayEvents.length}
                      </span>
                    )}
                  </div>

                  {/* Indicadores limpios sin cortes de texto torpes */}
                  {isLoading ? (
                    <div className="flex flex-col gap-1 w-full">
                      {cell.isCurrentMonth && cell.dayNumber % 5 === 0 && (
                        <span className="tech-skeleton h-3.5 w-full block" />
                      )}
                    </div>
                  ) : dayEvents.length > 0 ? (
                    <div className="flex flex-col gap-1 w-full">
                      {dayEvents.slice(0, 2).map((ev) => {
                        const meta = getEventTypeMeta(ev.type);
                        const subject = ev.subjectId !== 'general' ? SUBJECT_MAP[ev.subjectId] : null;
                        return (
                          <div
                            key={ev.id}
                            draggable={isAdmin}
                            onDragStart={(e) => {
                              if (!isAdmin) return;
                              e.stopPropagation();
                              setDraggedEvent(ev);
                              e.dataTransfer.effectAllowed = 'move';
                              e.dataTransfer.setData('text/plain', ev.id);
                            }}
                            onDragEnd={() => {
                              setDraggedEvent(null);
                              setDragOverDateStr(null);
                            }}
                            onClick={(e) => {
                              // Evitar abrir el modal si el usuario solo está haciendo clic/arrastrando una ficha
                              if (isAdmin) {
                                e.stopPropagation();
                                setSelectedDateStr(cell.dateStr);
                              }
                            }}
                            title={isAdmin ? `${ev.title} (arrastra a otro día para mover)` : ev.title}
                            className={`flex items-center gap-1.5 px-1.5 py-0.5 rounded-[2px] border text-[10px] font-mono-tabular leading-tight ${meta.badge} ${
                              ev.completed ? 'opacity-50 line-through' : ''
                            } ${isAdmin ? 'cursor-grab active:cursor-grabbing' : ''} ${
                              draggedEvent?.id === ev.id ? 'opacity-40' : ''
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dot}`} />
                            <span className="font-semibold truncate">
                              {subject ? subject.code : meta.short}
                            </span>
                            <span className="hidden xl:inline text-[9.5px] opacity-80 shrink-0">
                              · {meta.short}
                            </span>
                          </div>
                        );
                      })}
                      {dayEvents.length > 2 && (
                        <span className="font-mono-tabular text-[9.5px] text-[var(--ink-muted)] px-1">
                          +{dayEvents.length - 2} más
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="h-2" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Panel lateral derecho: Detalle del día o Resumen + Próximos */}
        <aside
          aria-label="Detalle del día seleccionado"
          className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[4px] flex flex-col overflow-hidden"
        >
          {/* Cabecera del día seleccionado */}
          <div className="px-4 py-3.5 bg-[var(--bg-inset)] border-b border-[var(--rule-medium)] flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="font-mono-tabular text-[10px] tracking-[0.08em] uppercase text-[var(--ink-muted)]">
                  DÍA SELECCIONADO
                </span>
                <span
                  className={`font-mono-tabular text-[10px] px-1.5 py-0.2 rounded-[2px] border ${selectedBadge.cls}`}
                >
                  {selectedBadge.label}
                </span>
              </div>
              <h3 className="font-display text-base font-semibold text-[var(--ink-primary)] capitalize flex items-center gap-2">
                <CalendarIcon size={15} className="text-[var(--sig-active)] shrink-0" />
                <span>{formatReadableDate(selectedDateStr)}</span>
              </h3>
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingEvent(null);
                setIsModalOpen(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[3px] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--rule-medium)] hover:border-[var(--sig-active)] text-[11px] font-semibold text-[var(--ink-primary)] transition-colors cursor-pointer shrink-0"
            >
              <Plus size={13} /> Añadir
            </button>
          </div>

          <div className="p-4 flex flex-col gap-4">
            {isLoading ? (
              <div className="flex flex-col gap-3" aria-busy="true">
                <span className="tech-skeleton h-9 w-full block" />
                <div className="grid grid-cols-3 gap-2">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="tech-skeleton h-12 w-full block" />
                  ))}
                </div>
                <span className="tech-skeleton h-3 w-36 block mt-1" />
                {[0, 1, 2].map((i) => (
                  <span key={i} className="tech-skeleton h-14 w-full block" />
                ))}
              </div>
            ) : selectedDayEvents.length > 0 ? (
              <div className="flex flex-col gap-2.5 max-h-[480px] overflow-y-auto pr-0.5">
                {selectedDayEvents.map((ev) => {
                  const meta = getEventTypeMeta(ev.type);
                  const subject = ev.subjectId !== 'general' ? SUBJECT_MAP[ev.subjectId] : null;

                  return (
                    <div
                      key={ev.id}
                      draggable={isAdmin}
                      onDragStart={(e) => {
                        if (!isAdmin) return;
                        setDraggedEvent(ev);
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', ev.id);
                      }}
                      onDragEnd={() => {
                        setDraggedEvent(null);
                        setDragOverDateStr(null);
                      }}
                      className={`p-3 rounded-[3px] bg-[var(--bg-elevated)] border border-[var(--rule-hairline)] flex flex-col gap-2 transition-colors ${
                        ev.completed ? 'opacity-55' : ''
                      } ${isAdmin ? 'cursor-grab active:cursor-grabbing' : ''} ${
                        draggedEvent?.id === ev.id ? 'opacity-45' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`font-mono-tabular text-[10px] font-semibold px-1.5 py-0.5 rounded-[2px] border ${meta.badge}`}
                          >
                            {meta.label.toUpperCase()}
                          </span>
                          {subject && (
                            <span className="font-mono-tabular text-[10.5px] font-semibold px-1.5 py-0.5 rounded-[2px] bg-[var(--bg-inset)] border border-[var(--rule-medium)] text-[var(--ink-primary)]">
                              {subject.code}
                            </span>
                          )}
                          {ev.isOfficial && (
                            <span className="font-mono-tabular text-[10px] px-1.5 py-0.5 rounded-[2px] bg-[var(--sig-event-bg)] text-[var(--sig-event)] border border-[rgba(251,191,36,0.3)] inline-flex items-center gap-1">
                              <Star size={10} /> Oficial
                            </span>
                          )}
                        </div>

                        {isAdmin && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingEvent(ev);
                                setIsModalOpen(true);
                              }}
                              className="p-1 text-[var(--ink-muted)] hover:text-[var(--sig-active)] transition-colors cursor-pointer"
                              title="Editar evento"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(ev.id, ev.title)}
                              className="p-1 text-[var(--ink-muted)] hover:text-[var(--sig-danger)] transition-colors cursor-pointer"
                              title="Eliminar evento"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        )}
                      </div>

                      <div>
                        <h4
                          className={`text-[13.5px] font-semibold text-[var(--ink-primary)] leading-snug ${
                            ev.completed ? 'line-through' : ''
                          }`}
                        >
                          {ev.title}
                        </h4>
                        {subject && (
                          <span className="text-[11.5px] text-[var(--ink-secondary)]">
                            {subject.name}
                          </span>
                        )}
                      </div>

                      {ev.description && (
                        <p className="text-xs text-[var(--ink-secondary)] leading-relaxed bg-[var(--bg-inset)] px-2.5 py-2 rounded-[2px] border border-[var(--rule-hairline)]">
                          {ev.description}
                        </p>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--rule-hairline)] text-[11px] text-[var(--ink-muted)]">
                        <div className="flex items-center gap-3 font-mono-tabular">
                          {ev.time && (
                            <span className="inline-flex items-center gap-1 text-[var(--ink-secondary)]">
                              <Clock size={11} /> {ev.time}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 truncate max-w-[130px]">
                            <User size={11} /> {ev.authorName || 'Grupo DM2A'}
                          </span>
                        </div>

                        {isAdmin ? (
                          <button
                            type="button"
                            onClick={() => handleToggle(ev.id)}
                            className={`inline-flex items-center gap-1 font-mono-tabular text-[11px] font-semibold px-2 py-0.5 rounded-[2px] border transition-colors cursor-pointer ${
                              ev.completed
                                ? 'bg-[var(--sig-active-bg)] text-[var(--sig-active)] border-[rgba(52,211,153,0.4)]'
                                : 'bg-[var(--bg-inset)] text-[var(--ink-secondary)] border-[var(--rule-medium)] hover:text-[var(--ink-primary)]'
                            }`}
                          >
                            <Check size={11} />
                            {ev.completed ? 'Hecho' : 'Completar'}
                          </button>
                        ) : (
                          <span
                            className={`font-mono-tabular text-[11px] font-semibold ${
                              ev.completed ? 'text-[var(--sig-active)]' : 'text-[var(--ink-muted)]'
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
            ) : (
              /* Estado útil cuando el día está libre: Resumen del mes + Próximos eventos con salto directo */
              <div className="flex flex-col gap-4">
                <div className="px-3 py-2.5 rounded-[3px] bg-[var(--bg-inset)] border border-[var(--rule-hairline)] text-xs text-[var(--ink-secondary)] flex items-center justify-between gap-2">
                  <span>Sin eventos programados en esta fecha.</span>
                  <span className="font-mono-tabular text-[10.5px] text-[var(--sig-active)]">
                    DÍA LIBRE
                  </span>
                </div>

                {/* Resumen rápido del mes */}
                <div className="flex flex-col gap-2">
                  <span className="font-mono-tabular text-[10px] tracking-[0.08em] uppercase text-[var(--ink-muted)]">
                    RESUMEN DE {MONTH_NAMES[month].toUpperCase()} ({monthSummary.total})
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setFilterType(filterType === 'exam' ? 'all' : 'exam')}
                      className="p-2 rounded-[3px] bg-[var(--bg-elevated)] border border-[var(--rule-hairline)] hover:border-[var(--rule-strong)] text-left cursor-pointer transition-colors"
                    >
                      <span className="block font-mono-tabular text-[10px] text-[#fca5a5]">
                        Exámenes
                      </span>
                      <span className="font-mono-tabular text-sm font-bold text-[var(--ink-primary)]">
                        {monthSummary.exams}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setFilterType(filterType === 'assignment' ? 'all' : 'assignment')
                      }
                      className="p-2 rounded-[3px] bg-[var(--bg-elevated)] border border-[var(--rule-hairline)] hover:border-[var(--rule-strong)] text-left cursor-pointer transition-colors"
                    >
                      <span className="block font-mono-tabular text-[10px] text-[#7dd3fc]">
                        Tareas
                      </span>
                      <span className="font-mono-tabular text-sm font-bold text-[var(--ink-primary)]">
                        {monthSummary.assignments}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterType(filterType === 'project' ? 'all' : 'project')}
                      className="p-2 rounded-[3px] bg-[var(--bg-elevated)] border border-[var(--rule-hairline)] hover:border-[var(--rule-strong)] text-left cursor-pointer transition-colors"
                    >
                      <span className="block font-mono-tabular text-[10px] text-[#fde68a]">
                        Proyectos
                      </span>
                      <span className="font-mono-tabular text-sm font-bold text-[var(--ink-primary)]">
                        {monthSummary.projects}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Próximos exámenes y entregas con salto directo a su fecha */}
                <div className="flex flex-col gap-2">
                  <span className="font-mono-tabular text-[10px] tracking-[0.08em] uppercase text-[var(--ink-muted)]">
                    PRÓXIMAS FECHAS DEL CURSO
                  </span>

                  {upcomingList.length === 0 ? (
                    <div className="px-3 py-3 rounded-[3px] bg-[var(--bg-elevated)] border border-[var(--rule-hairline)] text-xs text-[var(--ink-muted)]">
                      No hay próximos exámenes ni entregas pendientes.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-1.5">
                      {upcomingList.map((ev) => {
                        const meta = getEventTypeMeta(ev.type);
                        const subject =
                          ev.subjectId !== 'general' ? SUBJECT_MAP[ev.subjectId] : null;
                        const rel = getRelativeDayBadge(ev.date);

                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => handleJumpToDate(ev.date)}
                            className="w-full text-left px-3 py-2 rounded-[3px] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--rule-hairline)] hover:border-[var(--rule-strong)] transition-colors cursor-pointer flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${meta.dot}`}
                                aria-hidden="true"
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-medium text-[var(--ink-primary)] truncate">
                                  {ev.title}
                                </div>
                                <div className="font-mono-tabular text-[10px] text-[var(--ink-muted)]">
                                  {subject ? subject.code : 'GENERAL'} · {ev.date}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <span
                                className={`font-mono-tabular text-[9.5px] px-1.5 py-0.5 rounded-[2px] border ${rel.cls}`}
                              >
                                {rel.label}
                              </span>
                              <ArrowUpRight size={13} className="text-[var(--ink-muted)]" />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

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
    </div>
  );
}
