import { AcademicEvent } from '@/types/calendar';

export function getLocalTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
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
  return `${endOfNextWeek.getFullYear()}-${String(endOfNextWeek.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(endOfNextWeek.getDate()).padStart(2, '0')}`;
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
