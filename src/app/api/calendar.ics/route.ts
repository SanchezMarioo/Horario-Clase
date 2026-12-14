import { NextRequest } from 'next/server';
import { fetchPublicEvents } from '@/lib/calendarStore';
import { getSchoolCalendarAsFeedEvents } from '@/data/academicCalendarData';
import { SUBJECT_MAP } from '@/data/scheduleData';
import { SUBJECT_IDS, type SubjectId } from '@/types/schedule';
import type { CalendarEventType } from '@/types/calendar';
import {
  buildCalendarFeedIcs,
  type ICloudSubjectInfo,
  type ICloudSyncableEvent,
} from '@/lib/icloudCalendarIcs';

const VALID_EVENT_TYPES = new Set<CalendarEventType>([
  'exam',
  'assignment',
  'project',
  'reminder',
]);
const VALID_SUBJECT_IDS = new Set<string>(SUBJECT_IDS);

function parseTypeFilter(raw: string | null): Set<CalendarEventType> | null {
  if (!raw || raw.trim().toLowerCase() === 'all') {
    return null;
  }

  const parsed = raw
    .split(',')
    .map((part) => part.trim().toLowerCase())
    .filter((part): part is CalendarEventType =>
      VALID_EVENT_TYPES.has(part as CalendarEventType)
    );

  return parsed.length > 0 ? new Set(parsed) : null;
}

function parseSubjectFilter(raw: string | null): SubjectId | 'general' | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.toLowerCase() === 'all') return null;
  if (trimmed === 'general') return 'general';
  return VALID_SUBJECT_IDS.has(trimmed) ? (trimmed as SubjectId) : null;
}

function getSubjectInfo(subjectId: string): ICloudSubjectInfo | null {
  if (!subjectId || subjectId === 'general') return null;
  const mod = SUBJECT_MAP[subjectId as SubjectId];
  return mod ? { code: mod.code, name: mod.name } : null;
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const typeFilter = parseTypeFilter(searchParams.get('type'));
  const subjectFilter = parseSubjectFilter(searchParams.get('subject'));
  const isDownload =
    searchParams.get('download') === '1' || searchParams.get('download') === 'true';

  const publicEvents = await fetchPublicEvents();

  const filteredEvents = publicEvents.filter((ev) => {
    if (typeFilter && !typeFilter.has(ev.type)) return false;
    if (subjectFilter && ev.subjectId !== subjectFilter) return false;
    return true;
  });

  const syncableEvents: ICloudSyncableEvent[] = [
    ...filteredEvents.map((ev) => ({
      id: ev.id,
      title: ev.title,
      type: ev.type,
      subjectId: ev.subjectId,
      date: ev.date,
      time: ev.time ?? null,
      description: ev.description ?? null,
      priority: ev.priority,
      completed: ev.completed,
      isOfficial: ev.isOfficial,
      createdAt: new Date(ev.createdAt),
      updatedAt: new Date(ev.updatedAt),
    })),
    ...(!typeFilter && !subjectFilter ? getSchoolCalendarAsFeedEvents() : []),
  ];

  const isExamsOnly = typeFilter?.size === 1 && typeFilter.has('exam');
  const subjectMod =
    subjectFilter && subjectFilter !== 'general' ? SUBJECT_MAP[subjectFilter] : null;

  const baseName = isExamsOnly ? 'Exámenes DM2A' : 'Calendario DM2A';
  const calendarName = subjectMod ? `${baseName} · ${subjectMod.code}` : baseName;
  const filenameBase = isExamsOnly ? 'dm2a-examenes' : 'dm2a-calendario';
  const filename = subjectMod
    ? `${filenameBase}-${subjectMod.code.toLowerCase()}.ics`
    : `${filenameBase}.ics`;

  const timezone = process.env.ICLOUD_TIMEZONE?.trim() || 'Europe/Madrid';

  const icsBody = buildCalendarFeedIcs(syncableEvents, {
    calendarName,
    calendarDescription: isExamsOnly
      ? 'Exámenes oficiales y fechas de prueba del grupo DM2A (2º DAM)'
      : 'Exámenes, entregas, festivos y vacaciones escolares del grupo DM2A (2º DAM)',
    timezone,
    reminderMinutes: 1440,
    getSubjectInfo,
  });

  return new Response(icsBody, {
    status: 200,
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `${isDownload ? 'attachment' : 'inline'}; filename="${filename}"`,
      'Cache-Control': isDownload
        ? 'no-store'
        : 'public, max-age=300, s-maxage=300, stale-while-revalidate=60',
      'X-Content-Type-Options': 'nosniff',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
