import { AcademicEvent, CalendarEventType } from '@/types/calendar';

export const MIN_CALENDAR_YEAR = 2020;
export const MAX_CALENDAR_YEAR = 2035;

export const MONTH_NAMES = [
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
] as const;

export const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;
export const WEEKDAY_INITIALS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const;

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
});

const READABLE_DATE_FORMATTER = new Intl.DateTimeFormat('es-ES', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

export const EVENT_TYPE_META: Record<
  CalendarEventType,
  { label: string; dot: string; text: string; activeClass: string }
> = {
  exam: {
    label: 'Examen',
    dot: 'bg-[var(--sig-danger)]',
    text: 'text-[var(--sig-danger)]',
    activeClass:
      'bg-[var(--sig-danger-bg)] text-[var(--sig-danger)] border-[rgba(168,53,36,0.45)]',
  },
  assignment: {
    label: 'Tarea',
    dot: 'bg-[var(--sig-task)]',
    text: 'text-[var(--sig-task)]',
    activeClass:
      'bg-[var(--sig-task-bg)] text-[var(--sig-task)] border-[rgba(107,83,44,0.45)]',
  },
  project: {
    label: 'Proyecto',
    dot: 'bg-[var(--sig-event)]',
    text: 'text-[var(--sig-event)]',
    activeClass:
      'bg-[var(--sig-event-bg)] text-[var(--sig-event)] border-[rgba(138,86,18,0.45)]',
  },
  reminder: {
    label: 'Aviso',
    dot: 'bg-[var(--sig-ok)]',
    text: 'text-[var(--sig-ok)]',
    activeClass:
      'bg-[var(--sig-ok-bg)] text-[var(--sig-ok)] border-[rgba(46,107,70,0.45)]',
  },
};

export interface CalendarGridCell {
  key: string;
  dateStr: string;
  dayNumber: number;
  isCurrentMonth: boolean;
}

/**
 * Comprueba que una cadena YYYY-MM-DD represente una fecha de calendario real entre 2020 y 2035.
 */
export function isValidCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (year < MIN_CALENDAR_YEAR || year > MAX_CALENDAR_YEAR) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function formatLocalDate(y: number, m: number, d: number): string {
  const dt = new Date(y, m, d);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

export function getLocalTodayIso(): string {
  const now = new Date();
  return formatLocalDate(now.getFullYear(), now.getMonth(), now.getDate());
}

export function parseIsoDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d);
}

export function formatDisplayDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
}

export function formatShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return SHORT_DATE_FORMATTER.format(new Date(y, m - 1, d));
}

export function formatReadableDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const formatted = READABLE_DATE_FORMATTER.format(new Date(y, m - 1, d));
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatDateTimeShort(isoStr: string): string {
  return DATE_TIME_FORMATTER.format(new Date(isoStr));
}

export function formatAbsenceHours(hours: number): string {
  return `${Number(hours.toFixed(1))}h`;
}

export function compareIsoDatesAsc(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function compareIsoDatesDesc(a: string, b: string): number {
  return a > b ? -1 : a < b ? 1 : 0;
}

export function getRelativeDayLabel(
  dateStr: string,
  variant: 'calendar' | 'widget' = 'calendar'
): { label: string; cls: string } {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [y, m, d] = dateStr.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const diffDays = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (variant === 'widget') {
    if (diffDays < 0) return { label: 'Pasado', cls: 'text-[var(--ink-muted)]' };
    if (diffDays === 0) return { label: 'Hoy', cls: 'text-[var(--sig-danger)] font-bold' };
    if (diffDays === 1) return { label: 'Mañana', cls: 'text-[var(--sig-warn)] font-bold' };
    if (diffDays <= 4) return { label: `En ${diffDays}d`, cls: 'text-[var(--sig-event)] font-semibold' };
    return { label: `En ${diffDays}d`, cls: 'text-[var(--ink-secondary)]' };
  }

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

export function buildMonthGrid(year: number, month: number): CalendarGridCell[] {
  const firstDayOfMonth = new Date(year, month, 1);
  const lastDayOfMonth = new Date(year, month + 1, 0);

  let startDayIndex = firstDayOfMonth.getDay() - 1;
  if (startDayIndex === -1) startDayIndex = 6;

  const daysInMonth = lastDayOfMonth.getDate();
  const prevMonthLastDay = new Date(year, month, 0).getDate();

  const cells: CalendarGridCell[] = [];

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
}

function getEndOfNextWeekIso(): string {
  const now = new Date();
  const day = now.getDay();
  const daysUntilThisSunday = day === 0 ? 0 : 7 - day;
  const endOfNextWeek = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + daysUntilThisSunday + 7
  );
  return formatLocalDate(
    endOfNextWeek.getFullYear(),
    endOfNextWeek.getMonth(),
    endOfNextWeek.getDate()
  );
}

export function compareAcademicEventsChronologically(
  a: Pick<AcademicEvent, 'date' | 'time'>,
  b: Pick<AcademicEvent, 'date' | 'time'>
): number {
  if (a.date !== b.date) {
    return a.date < b.date ? -1 : 1;
  }
  if (a.time && b.time) {
    return a.time < b.time ? -1 : a.time > b.time ? 1 : 0;
  }
  if (a.time) return -1;
  if (b.time) return 1;
  return 0;
}

/**
 * Devuelve todos los eventos pendientes desde hoy hasta el final de la siguiente semana.
 * Si en ese rango hay menos de `minCount` (3), completa con los siguientes eventos próximos.
 */
export function computeUpcomingEvents(events: AcademicEvent[], minCount = 3): AcademicEvent[] {
  const today = getLocalTodayIso();
  const endOfNextWeek = getEndOfNextWeekIso();

  const futurePending = events
    .filter((ev) => !ev.completed && ev.date >= today)
    .sort(compareAcademicEventsChronologically);
  const untilNextWeek = futurePending.filter((ev) => ev.date <= endOfNextWeek);

  if (untilNextWeek.length >= minCount) {
    return untilNextWeek;
  }

  return futurePending.slice(0, minCount);
}
