'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { AcademicEvent, CalendarEventType } from '@/types/calendar';
import { AbsenceRecord } from '@/types/absence';
import { SubjectId } from '@/types/schedule';
import { SUBJECT_MODULES, SUBJECT_MAP } from '@/data/scheduleData';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Clock,
  Trash2,
  Pencil,
  Check,
  ArrowUpRight,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import {
  deleteEventAction,
  moveEventDateAction,
  toggleEventCompleteAction,
} from '@/app/actions/calendar';
import { deleteAbsenceAction } from '@/app/actions/absences';
import { toast } from 'sonner';

const loadAddEventModal = () => import('./AddEventModal');
const AddEventModal = dynamic(loadAddEventModal);

type CalendarFilterType = 'all' | CalendarEventType | 'absence';

interface CalendarMonthViewProps {
  events: AcademicEvent[];
  absences?: AbsenceRecord[];
  activeSubjectFilter?: 'all' | SubjectId;
  onSelectSubjectFilter?: (subjectId: 'all' | SubjectId) => void;
  onRefresh?: () => void;
  onAbsenceChanged?: () => void;
  onOpenAddAbsence?: (dateStr: string) => void;
  isAdmin?: boolean;
  isSignedIn?: boolean;
  isLoading?: boolean;
  isAbsencesLoading?: boolean;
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
  const formatted = dt.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function formatShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
}

function formatHours(hours: number): string {
  const rounded = Number(hours.toFixed(1));
  return `${rounded}h`;
}

function getRelativeDayLabel(dateStr: string): { label: string; cls: string } {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [y, m, d] = dateStr.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const diffDays = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    return { label: 'Hoy', cls: 'text-[var(--sig-active)] font-bold' };
  }
  if (diffDays === 1) {
    return { label: 'Mañana', cls: 'text-[var(--sig-warn)] font-bold' };
  }
  if (diffDays > 1 && diffDays <= 7) {
    return { label: `En ${diffDays} días`, cls: 'text-[var(--sig-event)] font-semibold' };
  }
  if (diffDays > 7) {
    return { label: `En ${diffDays} días`, cls: 'text-[var(--ink-secondary)]' };
  }
  return { label: `Hace ${Math.abs(diffDays)}d`, cls: 'text-[var(--ink-muted)]' };
}

function getEventTypeMeta(type: CalendarEventType) {
  switch (type) {
    case 'exam':
      return {
        label: 'Examen',
        dot: 'bg-[var(--sig-danger)]',
        text: 'text-[var(--sig-danger)]',
      };
    case 'assignment':
      return {
        label: 'Tarea',
        dot: 'bg-[var(--sig-task)]',
        text: 'text-[var(--sig-task)]',
      };
    case 'project':
      return {
        label: 'Proyecto',
        dot: 'bg-[var(--sig-event)]',
        text: 'text-[var(--sig-event)]',
      };
    case 'reminder':
      return {
        label: 'Aviso',
        dot: 'bg-[var(--sig-ok)]',
        text: 'text-[var(--sig-ok)]',
      };
  }
}

export default function CalendarMonthView({
  events,
  absences = [],
  activeSubjectFilter,
  onSelectSubjectFilter,
  onRefresh,
  onAbsenceChanged,
  onOpenAddAbsence,
  isAdmin = false,
  isSignedIn = false,
  isLoading = false,
  isAbsencesLoading = false,
}: CalendarMonthViewProps) {
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [selectedDateStr, setSelectedDateStr] = useState<string>(() => getTodayStr());
  const [filterType, setFilterType] = useState<CalendarFilterType>('all');
  const [localSubjectFilter, setLocalSubjectFilter] = useState<'all' | SubjectId>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<AcademicEvent | null>(null);
  const [draggedEvent, setDraggedEvent] = useState<AcademicEvent | null>(null);
  const [dragOverDateStr, setDragOverDateStr] = useState<string | null>(null);
  const [localEvents, setLocalEvents] = useState<AcademicEvent[]>(events);
  const [localAbsences, setLocalAbsences] = useState<AbsenceRecord[]>(absences);

  useEffect(() => {
    setLocalEvents(events);
  }, [events]);

  useEffect(() => {
    setLocalAbsences(absences);
  }, [absences]);

  useEffect(() => {
    if (isAdmin) {
      void loadAddEventModal();
    }
  }, [isAdmin]);

  const effectiveSubjectFilter = activeSubjectFilter ?? localSubjectFilter;
  const setEffectiveSubjectFilter = (id: 'all' | SubjectId) => {
    if (onSelectSubjectFilter) {
      onSelectSubjectFilter(id);
    } else {
      setLocalSubjectFilter(id);
    }
  };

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

  const filteredEvents = useMemo(() => {
    if (filterType === 'absence') return [];
    return localEvents.filter((ev) => {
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
  }, [localEvents, filterType, effectiveSubjectFilter]);

  const filteredAbsences = useMemo(() => {
    if (filterType !== 'all' && filterType !== 'absence') return [];
    return localAbsences.filter((a) => {
      if (effectiveSubjectFilter !== 'all' && a.subjectId !== effectiveSubjectFilter) {
        return false;
      }
      return true;
    });
  }, [localAbsences, filterType, effectiveSubjectFilter]);

  const eventsByDate = useMemo(() => {
    const map: Record<string, AcademicEvent[]> = {};
    for (const ev of filteredEvents) {
      if (!map[ev.date]) map[ev.date] = [];
      map[ev.date].push(ev);
    }
    return map;
  }, [filteredEvents]);

  const absencesByDate = useMemo(() => {
    const map: Record<string, AbsenceRecord[]> = {};
    for (const ab of filteredAbsences) {
      if (!map[ab.date]) map[ab.date] = [];
      map[ab.date].push(ab);
    }
    return map;
  }, [filteredAbsences]);

  const selectedDayEvents = useMemo(
    () => eventsByDate[selectedDateStr] || [],
    [eventsByDate, selectedDateStr]
  );

  const selectedDayAbsences = useMemo(
    () => absencesByDate[selectedDateStr] || [],
    [absencesByDate, selectedDateStr]
  );

  const selectedDayAbsenceHours = useMemo(
    () => selectedDayAbsences.reduce((sum, a) => sum + a.hours, 0),
    [selectedDayAbsences]
  );

  const monthSummary = useMemo(() => {
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}-`;
    const inMonth = localEvents.filter((e) => {
      if (!e.date.startsWith(prefix)) return false;
      if (
        effectiveSubjectFilter !== 'all' &&
        e.subjectId !== effectiveSubjectFilter &&
        e.subjectId !== 'general'
      ) {
        return false;
      }
      return true;
    });
    return {
      total: inMonth.length,
      exams: inMonth.filter((e) => e.type === 'exam').length,
      assignments: inMonth.filter((e) => e.type === 'assignment').length,
      projects: inMonth.filter((e) => e.type === 'project').length,
      items:
        filterType === 'absence'
          ? []
          : inMonth.filter((e) => filterType === 'all' || e.type === filterType),
    };
  }, [localEvents, year, month, effectiveSubjectFilter, filterType]);

  const monthAbsenceSummary = useMemo(() => {
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}-`;
    const inMonth = localAbsences.filter((a) => {
      if (!a.date.startsWith(prefix)) return false;
      if (effectiveSubjectFilter !== 'all' && a.subjectId !== effectiveSubjectFilter) {
        return false;
      }
      return true;
    });
    const totalHours = inMonth.reduce((sum, a) => sum + a.hours, 0);
    const unjustifiedHours = inMonth
      .filter((a) => !a.justified)
      .reduce((sum, a) => sum + a.hours, 0);
    return {
      count: inMonth.length,
      totalHours,
      unjustifiedHours,
      items: inMonth.slice().sort((a, b) => b.date.localeCompare(a.date)),
    };
  }, [localAbsences, year, month, effectiveSubjectFilter]);

  const upcomingList = useMemo(() => {
    return filteredEvents
      .filter((e) => e.date >= todayStr && !e.completed)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 6);
  }, [filteredEvents, todayStr]);

  const handleDeleteAbsence = (absence: AbsenceRecord) => {
    const mod = SUBJECT_MAP[absence.subjectId];
    const modLabel = mod ? `${mod.code} · ${formatHours(absence.hours)}` : formatHours(absence.hours);
    toast(`¿Eliminar falta (${modLabel})?`, {
      description: 'Se recalculará tu margen del 12% en el módulo.',
      action: {
        label: 'Eliminar',
        onClick: async () => {
          const previous = localAbsences;
          setLocalAbsences((prev) => prev.filter((a) => a.id !== absence.id));
          const res = await deleteAbsenceAction(absence.id);
          if (!res.success) {
            setLocalAbsences(previous);
            toast.error('Error al eliminar falta', { description: res.error });
            return;
          }
          toast.success('Falta eliminada');
          if (onAbsenceChanged) onAbsenceChanged();
        },
      },
      cancel: { label: 'Cancelar', onClick: () => {} },
    });
  };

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
          toast.success('Evento eliminado');
          if (onRefresh) onRefresh();
        },
      },
      cancel: { label: 'Cancelar', onClick: () => {} },
    });
  };

  const togglingIdsRef = React.useRef<Set<string>>(new Set());

  const handleToggle = async (id: string) => {
    if (togglingIdsRef.current.has(id)) return;
    togglingIdsRef.current.add(id);

    const previous = localEvents;
    setLocalEvents((prev) =>
      prev.map((e) => (e.id === id ? { ...e, completed: !e.completed } : e))
    );
    try {
      const res = await toggleEventCompleteAction(id);
      if (!res.success) {
        setLocalEvents(previous);
        toast.error('Error al actualizar estado', { description: res.error });
        return;
      }
      toast.success(res.data ? 'Marcado como completado' : 'Marcado como pendiente');
      if (onRefresh) onRefresh();
    } finally {
      togglingIdsRef.current.delete(id);
    }
  };

  const handleMoveEvent = async (ev: AcademicEvent, targetDateStr: string) => {
    if (ev.date === targetDateStr) return;
    const previousDate = ev.date;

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

  const selectedRel = getRelativeDayLabel(selectedDateStr);
  const isFiltered = filterType !== 'all' || effectiveSubjectFilter !== 'all';
  const filterTitleMap: Record<CalendarFilterType, string> = {
    all: 'Eventos',
    exam: 'Exámenes',
    assignment: 'Tareas',
    project: 'Proyectos',
    reminder: 'Avisos',
    absence: 'Mis faltas',
  };
  const filteredSortedAll = useMemo(() => {
    const upcoming = filteredEvents
      .filter((e) => e.date >= todayStr)
      .sort((a, b) => a.date.localeCompare(b.date));
    const past = filteredEvents
      .filter((e) => e.date < todayStr)
      .sort((a, b) => b.date.localeCompare(a.date));
    return [...upcoming, ...past];
  }, [filteredEvents, todayStr]);

  const sortedMonthFiltered = useMemo(() => {
    const upcoming = monthSummary.items
      .filter((e) => e.date >= todayStr)
      .sort((a, b) => a.date.localeCompare(b.date));
    const past = monthSummary.items
      .filter((e) => e.date < todayStr)
      .sort((a, b) => b.date.localeCompare(a.date));
    return [...upcoming, ...past];
  }, [monthSummary.items, todayStr]);

  const sortedAllAbsences = useMemo(
    () => filteredAbsences.slice().sort((a, b) => b.date.localeCompare(a.date)),
    [filteredAbsences]
  );

  const absenceListItems =
    monthAbsenceSummary.items.length > 0 ? monthAbsenceSummary.items : sortedAllAbsences;

  const directListItems = isFiltered
    ? sortedMonthFiltered.length > 0
      ? sortedMonthFiltered
      : filteredSortedAll
    : upcomingList.length > 0
    ? upcomingList
    : sortedMonthFiltered.slice(0, 6);
  const directListHeading =
    filterType === 'absence'
      ? monthAbsenceSummary.items.length > 0
        ? `Tus faltas en ${MONTH_NAMES[month]} (${monthAbsenceSummary.items.length})`
        : `Tus faltas registradas (${sortedAllAbsences.length})`
      : isFiltered
      ? monthSummary.items.length > 0
        ? `${filterTitleMap[filterType]} en ${MONTH_NAMES[month]} (${monthSummary.items.length})`
        : `${filterTitleMap[filterType]} del curso (${filteredSortedAll.length})`
      : upcomingList.length > 0
      ? 'Próximas fechas del curso'
      : `Eventos de ${MONTH_NAMES[month]}`;

  const monthSummaryBlock = (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-[var(--ink-primary)]">
          Resumen de {MONTH_NAMES[month]}
        </span>
        <span className="font-mono-tabular text-[var(--ink-muted)]">
          {monthSummary.total} eventos{monthAbsenceSummary.totalHours > 0 ? ` · ${formatHours(monthAbsenceSummary.totalHours)} faltas` : ''}
        </span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--rule-medium)] border-y border-[var(--rule-medium)] bg-[var(--bg-panel)]">
        <button
          type="button"
          onClick={() => setFilterType(filterType === 'exam' ? 'all' : 'exam')}
          className={`px-2.5 py-2 text-left transition-colors cursor-pointer ${
            filterType === 'exam' ? 'bg-[var(--sig-active-bg)]' : 'hover:bg-[var(--bg-elevated)]'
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
          onClick={() => setFilterType(filterType === 'assignment' ? 'all' : 'assignment')}
          className={`px-2.5 py-2 text-left transition-colors cursor-pointer ${
            filterType === 'assignment' ? 'bg-[var(--sig-active-bg)]' : 'hover:bg-[var(--bg-elevated)]'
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
          onClick={() => setFilterType(filterType === 'project' ? 'all' : 'project')}
          className={`px-2.5 py-2 text-left transition-colors cursor-pointer ${
            filterType === 'project' ? 'bg-[var(--sig-active-bg)]' : 'hover:bg-[var(--bg-elevated)]'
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
          onClick={() => setFilterType(filterType === 'absence' ? 'all' : 'absence')}
          className={`px-2.5 py-2 text-left transition-colors cursor-pointer ${
            filterType === 'absence' ? 'bg-[var(--sig-active-bg)]' : 'hover:bg-[var(--bg-elevated)]'
          }`}
        >
          <span className="block text-[11px] text-[var(--sig-warn)] font-semibold">
            Mis faltas
          </span>
          <span className="font-mono-tabular text-base font-bold text-[var(--ink-primary)]">
            {isSignedIn ? formatHours(monthAbsenceSummary.totalHours) : '—'}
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
                    onClick={() => handleJumpToDate(ab.date)}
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
                          {ab.justified ? 'Justificada' : 'Injustificada'} · {formatShortDate(ab.date)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`font-mono-tabular text-[11px] font-bold ${
                          ab.justified ? 'text-[var(--sig-ok)]' : 'text-[var(--sig-warn)]'
                        }`}
                      >
                        {formatHours(ab.hours)}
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
            const meta = getEventTypeMeta(ev.type);
            const subject = ev.subjectId !== 'general' ? SUBJECT_MAP[ev.subjectId] : null;
            const rel = getRelativeDayLabel(ev.date);

            return (
              <li key={ev.id}>
                <button
                  type="button"
                  onClick={() => handleJumpToDate(ev.date)}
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
                          ev.completed ? 'text-[var(--ink-secondary)]' : 'text-[var(--ink-primary)]'
                        }`}
                      >
                        {ev.title}
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[var(--ink-muted)]">
                        {subject ? subject.code : 'DM2A'} · {meta.label} · {formatShortDate(ev.date)}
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
    <div className="w-full flex flex-col gap-4">
      {/* Barra superior sin cajas envolventes */}
      <div className="pb-3 border-b border-[var(--rule-medium)] flex flex-wrap justify-between items-center gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[2px]">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Mes anterior"
              className="p-1.5 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)] transition-colors duration-100 cursor-pointer border-r border-[var(--rule-hairline)]"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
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
            onClick={handleGoToday}
            className="font-mono-tabular text-xs font-semibold px-2.5 py-1 rounded-[2px] bg-[var(--bg-panel)] border border-[var(--rule-medium)] text-[var(--sig-active)] hover:border-[var(--sig-active)] transition-colors duration-100 cursor-pointer"
          >
            Hoy
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrar calendario por módulo"
            value={effectiveSubjectFilter}
            onChange={(e) => setEffectiveSubjectFilter(e.target.value as 'all' | SubjectId)}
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
            {[
              { id: 'all', label: 'Todos', dot: null, isSquare: false },
              { id: 'exam', label: 'Exámenes', dot: 'bg-[var(--sig-danger)]', isSquare: false },
              { id: 'assignment', label: 'Tareas', dot: 'bg-[var(--sig-task)]', isSquare: false },
              { id: 'project', label: 'Proyectos', dot: 'bg-[var(--sig-event)]', isSquare: false },
              { id: 'absence', label: 'Faltas', dot: 'bg-[var(--sig-warn)]', isSquare: true },
            ].map((f) => {
              const active = filterType === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterType(f.id as CalendarFilterType)}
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

          <button
            type="button"
            onClick={() => {
              setEditingEvent(null);
              setIsModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] bg-[var(--sig-active)] hover:bg-[var(--sig-active-hover)] text-[var(--sig-active-ink)] text-xs font-bold transition-colors duration-100 cursor-pointer"
          >
            <Plus size={14} strokeWidth={2.5} /> Añadir evento
          </button>
        </div>
      </div>

      {/* Cuadrícula mensual + Hoja lateral del día y resumen útil */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] xl:grid-cols-[1fr_400px] gap-6 items-start">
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
              const dayEvents = eventsByDate[cell.dateStr] || [];
              const dayAbsences = !isAbsencesLoading ? absencesByDate[cell.dateStr] || [] : [];
              const dayAbsenceHours = dayAbsences.reduce((sum, a) => sum + a.hours, 0);
              const hasUnjustifiedAbsence = dayAbsences.some((a) => !a.justified);
              const isSelected = cell.dateStr === selectedDateStr;
              const isToday = cell.dateStr === todayStr;
              const isDragOver = dragOverDateStr === cell.dateStr && draggedEvent?.date !== cell.dateStr;

              return (
                <div
                  key={cell.key}
                  onClick={(e) => {
                    if ((e.target as HTMLElement).closest('button')) return;
                    setSelectedDateStr(cell.dateStr);
                  }}
                  onDoubleClick={() => {
                    setSelectedDateStr(cell.dateStr);
                    setEditingEvent(null);
                    setIsModalOpen(true);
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
                  className={`group min-h-[62px] sm:min-h-[98px] p-1.5 sm:p-2 text-left transition-colors duration-100 cursor-pointer flex flex-col justify-between gap-1 sm:gap-1.5 select-none ${
                    isDragOver
                      ? 'bg-[var(--sig-active-bg)] shadow-[inset_0_0_0_1.5px_var(--sig-active)]'
                      : isSelected
                      ? 'bg-[var(--sig-active-bg)] shadow-[inset_0_0_0_1.5px_var(--sig-active)]'
                      : cell.isCurrentMonth
                      ? 'bg-[var(--bg-panel)] hover:bg-[var(--bg-elevated)]'
                      : 'bg-[var(--bg-inset)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 w-full">
                    <button
                      type="button"
                      onClick={() => setSelectedDateStr(cell.dateStr)}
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
                          title={`${dayAbsences.length} ${dayAbsences.length === 1 ? 'falta' : 'faltas'} (${formatHours(dayAbsenceHours)})`}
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
                          <span>{formatHours(dayAbsenceHours)}</span>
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
                          setSelectedDateStr(cell.dateStr);
                          setEditingEvent(null);
                          setIsModalOpen(true);
                        }}
                        aria-label={`Añadir evento el ${cell.dateStr}`}
                        className="hidden sm:inline-flex opacity-0 group-hover:opacity-100 focus:opacity-100 p-0.5 text-[var(--ink-muted)] hover:text-[var(--sig-active)] transition-opacity cursor-pointer"
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                  </div>

                  {/* Móvil: puntos semánticos para eventos y cuadrados para faltas; Escritorio: texto inline */}
                  {isLoading ? (
                    <div className="flex flex-col gap-1 w-full">
                      {cell.isCurrentMonth && cell.dayNumber % 5 === 0 && (
                        <span className="tech-skeleton h-3.5 w-full block" />
                      )}
                    </div>
                  ) : dayEvents.length > 0 || dayAbsences.length > 0 ? (
                    <>
                      <div className="flex sm:hidden flex-wrap items-center gap-1 pt-0.5">
                        {dayEvents.slice(0, 3).map((ev) => {
                          const meta = getEventTypeMeta(ev.type);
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
                              title={ev.title}
                              className={`block text-[11.5px] leading-[1.28] line-clamp-2 ${
                                ev.completed
                                  ? 'text-[var(--ink-secondary)]'
                                  : 'text-[var(--ink-primary)]'
                              } ${isAdmin ? 'cursor-grab active:cursor-grabbing' : ''} ${
                                draggedEvent?.id === ev.id ? 'opacity-40' : ''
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
                                title={`${subject?.name || ab.subjectId} · ${formatHours(ab.hours)} · ${ab.justified ? 'Justificada' : 'Injustificada'}`}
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
                                  {formatHours(ab.hours)}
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
            })}
          </div>
        </div>

        {/* Columna derecha abierta (sin caja envolvente): detalle del día + listado directo */}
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
                        ? `${formatHours(selectedDayAbsenceHours)} de falta`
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
                onClick={() => {
                  setEditingEvent(null);
                  setIsModalOpen(true);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[2px] bg-[var(--bg-panel)] hover:bg-[var(--bg-elevated)] border border-[var(--rule-medium)] hover:border-[var(--rule-strong)] text-xs font-semibold text-[var(--ink-primary)] transition-colors duration-100 cursor-pointer"
              >
                <Plus size={13} /> Anotar
              </button>
            </div>
          </div>

          {!isAbsencesLoading && selectedDayAbsences.length > 0 && (
            <div className="flex flex-col gap-2 pb-3 border-b border-[var(--rule-medium)]">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[var(--ink-primary)]">
                  Mis faltas este día
                </span>
                <span className="font-mono-tabular font-bold text-[var(--sig-warn)]">
                  {formatHours(selectedDayAbsenceHours)}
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
                            · {formatHours(ab.hours)}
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
                        onClick={() => handleDeleteAbsence(ab)}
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
                    className={`py-3 flex flex-col gap-1.5 transition-colors ${
                      ev.completed ? 'opacity-65' : ''
                    } ${isAdmin ? 'cursor-grab active:cursor-grabbing' : ''} ${
                      draggedEvent?.id === ev.id ? 'opacity-45' : ''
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
                      <h4 className="text-sm font-bold text-[var(--ink-primary)] leading-snug">
                        {ev.title}
                      </h4>
                      {subject && (
                        <span className="text-xs text-[var(--ink-secondary)]">
                          {subject.name}
                        </span>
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
                          onClick={() => handleToggle(ev.id)}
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
                Fecha libre sin exámenes ni entregas.
              </span>
              <button
                type="button"
                onClick={() => {
                  setEditingEvent(null);
                  setIsModalOpen(true);
                }}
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
    </div>
  );
}
