import 'server-only';
import { unstable_cache } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { CACHE_TAGS } from '@/lib/cacheTags';
import { AcademicEvent, CalendarEventType, EventPriority } from '@/types/calendar';
import { SubjectId } from '@/types/schedule';

export { computeUpcomingEvents, getLocalTodayIso } from '@/lib/calendarUtils';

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
    authorName: e.isOfficial ? 'Delegación DM2A' : 'Grupo DM2A',
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
  };
}

export const fetchPublicEvents = unstable_cache(
  async (): Promise<AcademicEvent[]> => {
    const events = await prisma.academicEvent.findMany({
      select: PUBLIC_EVENT_SELECT,
      orderBy: [{ date: 'asc' }, { time: 'asc' }],
      take: 300,
    });
    return events.map(mapPublicEvent);
  },
  ['public-calendar-events-v2'],
  {
    revalidate: 300,
    tags: [CACHE_TAGS.calendar],
  }
);
