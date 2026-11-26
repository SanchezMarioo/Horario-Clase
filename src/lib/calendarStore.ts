import { unstable_cache } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { CACHE_TAGS } from '@/lib/cacheTags';
import { AcademicEvent, CalendarEventType, EventPriority } from '@/types/calendar';
import { SubjectId } from '@/types/schedule';

export const PUBLIC_EVENT_SELECT = {
  id: true,
  title: true,
  type: true,
  subjectId: true,
  date: true,
  time: true,
  description: true,
  priority: true,
  completed: true,
  isOfficial: true,
  authorName: true,
  createdAt: true,
  updatedAt: true,
} as const;

export function mapPublicEvent(e: {
  id: string;
  title: string;
  type: string;
  subjectId: string;
  date: string;
  time: string | null;
  description: string | null;
  priority: string;
  completed: boolean;
  isOfficial: boolean;
  authorName: string | null;
  createdAt: Date;
  updatedAt: Date;
}): AcademicEvent {
  return {
    id: e.id,
    title: e.title,
    type: e.type as CalendarEventType,
    subjectId: e.subjectId as SubjectId | 'general',
    date: e.date,
    time: e.time ?? undefined,
    description: e.description ?? undefined,
    priority: e.priority as EventPriority,
    completed: e.completed,
    isOfficial: e.isOfficial,
    authorName: e.authorName ?? undefined,
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
  };
}

export const fetchPublicEvents = unstable_cache(
  async (): Promise<AcademicEvent[]> => {
    const events = await prisma.academicEvent.findMany({
      select: PUBLIC_EVENT_SELECT,
      orderBy: [{ date: 'asc' }, { time: 'asc' }],
    });
    return events.map(mapPublicEvent);
  },
  ['public-calendar-events-v1'],
  {
    revalidate: 300,
    tags: [CACHE_TAGS.calendar],
  }
);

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

/**
 * Devuelve todos los eventos pendientes desde hoy hasta el final de la siguiente semana.
 * Si en ese rango hay menos de `minCount` (3), completa con los siguientes eventos próximos.
 */
export function computeUpcomingEvents(events: AcademicEvent[], minCount = 3): AcademicEvent[] {
  const today = getLocalTodayIso();
  const endOfNextWeek = getEndOfNextWeekIso();

  const futurePending = events.filter((ev) => !ev.completed && ev.date >= today);
  const untilNextWeek = futurePending.filter((ev) => ev.date <= endOfNextWeek);

  if (untilNextWeek.length >= minCount) {
    return untilNextWeek;
  }

  return futurePending.slice(0, minCount);
}
