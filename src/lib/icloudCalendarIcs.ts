export interface ICloudSyncableEvent {
  id: string;
  title: string;
  type: string;
  subjectId: string;
  date: string; // YYYY-MM-DD
  endDate?: string | null; // YYYY-MM-DD inclusivo para eventos de varios días
  time: string | null; // HH:mm o null
  description: string | null;
  priority: string;
  completed: boolean;
  isOfficial: boolean;
  disableAlarm?: boolean;
  createdAt: Date;
  updatedAt: Date;
  icloudUid?: string | null;
}

export interface ICloudSubjectInfo {
  code: string;
  name: string;
}

export interface BuildIcsOptions {
  timezone?: string;
  reminderMinutes?: number;
  subjectInfo?: ICloudSubjectInfo | null;
  now?: Date;
}

const DEFAULT_TIMEZONE = 'Europe/Madrid';
const DEFAULT_TIMED_DURATION_MINUTES = 60;

const EVENT_TYPE_LABELS: Record<string, string> = {
  exam: 'Examen',
  assignment: 'Tarea',
  project: 'Proyecto',
  reminder: 'Aviso',
  holiday: 'Festivo',
  'non-teaching': 'Día no lectivo',
  vacation: 'Vacaciones',
  milestone: 'Curso DM2A',
};

const SCHOOL_CALENDAR_TYPES = new Set([
  'holiday',
  'non-teaching',
  'vacation',
  'milestone',
]);

const PRIORITY_LABELS: Record<string, string> = {
  high: 'Alta',
  medium: 'Media',
  low: 'Baja',
};

/**
 * Genera el UID estable de iCalendar para un AcademicEvent.
 */
export function getEventIcloudUid(
  event: Pick<ICloudSyncableEvent, 'id' | 'icloudUid'>
): string {
  const existing = event.icloudUid?.trim();
  if (existing) return existing;
  const safeId = event.id.replace(/[^a-zA-Z0-9_-]/g, '');
  return `dm2a-${safeId}@horario-clase`;
}

/**
 * Nombre de archivo .ics válido como segmento único en CalDAV.
 */
export function getEventIcloudFilename(uid: string): string {
  const safe = uid.replace(/[^a-zA-Z0-9._@-]/g, '-');
  return safe.endsWith('.ics') ? safe : `${safe}.ics`;
}

/**
 * Escapa texto para propiedades TEXT de RFC 5545 evitando inyección de líneas ICS.
 */
export function escapeIcsText(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\r\n|\r/g, '\n')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}

/**
 * Pliega una línea iCalendar a un máximo de 75 octetos UTF-8 sin romper caracteres multibyte.
 */
export function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) {
    return line;
  }

  const chunks: string[] = [];
  let current = '';
  let currentBytes = 0;
  let maxBytes = 75;

  for (const ch of line) {
    const chBytes = encoder.encode(ch).length;
    if (currentBytes + chBytes > maxBytes && current.length > 0) {
      chunks.push(current);
      current = ` ${ch}`;
      currentBytes = 1 + chBytes;
      maxBytes = 75;
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }

  if (current.length > 0) {
    chunks.push(current);
  }

  return chunks.join('\r\n');
}

function pad2(num: number): string {
  return String(num).padStart(2, '0');
}

/**
 * Formatea una fecha JS como marca de tiempo UTC RFC 5545 (YYYYMMDDTHHMMSSZ).
 */
export function formatUtcIcsTimestamp(date: Date): string {
  return (
    `${date.getUTCFullYear()}` +
    `${pad2(date.getUTCMonth() + 1)}` +
    `${pad2(date.getUTCDate())}T` +
    `${pad2(date.getUTCHours())}` +
    `${pad2(date.getUTCMinutes())}` +
    `${pad2(date.getUTCSeconds())}Z`
  );
}

/**
 * Suma días a una fecha YYYY-MM-DD usando aritmética UTC sin derivas por DST.
 */
export function addDaysToIsoDate(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

/**
 * Suma minutos a una fecha YYYY-MM-DD y hora HH:mm en horario de pared local.
 */
export function addMinutesToLocalDateTime(
  dateStr: string,
  timeStr: string,
  minutesToAdd: number
): { date: string; time: string } {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, hh, mm + minutesToAdd, 0));
  return {
    date: `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`,
    time: `${pad2(dt.getUTCHours())}:${pad2(dt.getUTCMinutes())}`,
  };
}

function getTimezoneOffsetMs(timeZone: string, utcGuessMs: number): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(new Date(utcGuessMs));
  const map: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = Number(part.value);
    }
  }

  const hour = map.hour === 24 ? 0 : map.hour;
  const asUtc = Date.UTC(map.year, map.month - 1, map.day, hour, map.minute, map.second);
  return asUtc - utcGuessMs;
}

/**
 * Convierte fecha (YYYY-MM-DD) y hora (HH:mm) interpretadas en una zona horaria IANA a Date UTC.
 */
export function zonedDateTimeToUtc(
  dateStr: string,
  timeStr: string,
  timeZone: string
): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  const targetAsUtc = Date.UTC(y, m - 1, d, hh, mm, 0);

  let offset = getTimezoneOffsetMs(timeZone, targetAsUtc);
  let resolved = targetAsUtc - offset;
  const refinedOffset = getTimezoneOffsetMs(timeZone, resolved);
  if (refinedOffset !== offset) {
    offset = refinedOffset;
    resolved = targetAsUtc - offset;
  }

  return new Date(resolved);
}

function buildMadridVTimezoneLines(): string[] {
  return [
    'BEGIN:VTIMEZONE',
    'TZID:Europe/Madrid',
    'X-LIC-LOCATION:Europe/Madrid',
    'BEGIN:DAYLIGHT',
    'TZOFFSETFROM:+0100',
    'TZOFFSETTO:+0200',
    'TZNAME:CEST',
    'DTSTART:19700329T020000',
    'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
    'END:DAYLIGHT',
    'BEGIN:STANDARD',
    'TZOFFSETFROM:+0200',
    'TZOFFSETTO:+0100',
    'TZNAME:CET',
    'DTSTART:19701025T030000',
    'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
    'END:STANDARD',
    'END:VTIMEZONE',
  ];
}

export function buildIcsSummary(
  event: Pick<ICloudSyncableEvent, 'title' | 'type' | 'subjectId' | 'completed'>,
  subjectInfo?: ICloudSubjectInfo | null
): string {
  const prefixTag = subjectInfo ? `[${subjectInfo.code}]` : '[DM2A]';
  const typeLabel = EVENT_TYPE_LABELS[event.type] || 'Evento';
  const trimmedTitle = event.title.trim();

  let bodyTitle = trimmedTitle;
  if (event.type === 'exam') {
    if (!/\bexamen\b/i.test(trimmedTitle)) {
      bodyTitle = `Examen · ${trimmedTitle}`;
    }
  } else if (event.type !== 'milestone') {
    bodyTitle = `${typeLabel} · ${trimmedTitle}`;
  }

  const donePrefix = event.completed ? '✓ ' : '';
  return `${donePrefix}${prefixTag} ${bodyTitle}`;
}

export function buildIcsDescription(
  event: Pick<
    ICloudSyncableEvent,
    'type' | 'subjectId' | 'description' | 'priority' | 'completed' | 'isOfficial'
  >,
  subjectInfo?: ICloudSubjectInfo | null
): string {
  const lines: string[] = [];
  if (subjectInfo) {
    lines.push(`Módulo: ${subjectInfo.name} (${subjectInfo.code})`);
  } else {
    lines.push('Curso: DM2A (Aviso general)');
  }

  lines.push(`Tipo: ${EVENT_TYPE_LABELS[event.type] || event.type}`);
  if (!SCHOOL_CALENDAR_TYPES.has(event.type)) {
    lines.push(`Prioridad: ${PRIORITY_LABELS[event.priority] || event.priority}`);
    lines.push(`Estado: ${event.completed ? 'Completado' : 'Pendiente'}`);
  }
  if (event.isOfficial) {
    lines.push('Calendario oficial de DM2A');
  }

  const userDescription = event.description?.trim();
  if (userDescription) {
    lines.push('');
    lines.push(userDescription);
  }

  lines.push('');
  lines.push('Sincronizado automáticamente desde Horario DM2A');
  return lines.join('\n');
}

function buildAlarmTrigger(isAllDay: boolean, reminderMinutes: number): string {
  if (!isAllDay) {
    return `TRIGGER:-PT${reminderMinutes}M`;
  }

  // En eventos de día completo, ajustar al horario de mañana (09:00) para evitar avisos a medianoche.
  if (reminderMinutes === 1440) {
    return 'TRIGGER:-PT15H';
  }
  if (reminderMinutes === 2880) {
    return 'TRIGGER:-PT39H';
  }
  if (reminderMinutes === 60) {
    return 'TRIGGER:PT9H';
  }
  return `TRIGGER:-PT${reminderMinutes}M`;
}

export interface BuildFeedIcsOptions {
  calendarName?: string;
  calendarDescription?: string;
  timezone?: string;
  reminderMinutes?: number;
  getSubjectInfo?: (subjectId: string) => ICloudSubjectInfo | null;
  now?: Date;
}

function buildVEventLines(
  event: ICloudSyncableEvent,
  options: {
    timezone: string;
    reminderMinutes: number;
    subjectInfo?: ICloudSubjectInfo | null;
    now: Date;
    useMadridVTimezone: boolean;
  }
): string[] {
  const { timezone, reminderMinutes, subjectInfo, now, useMadridVTimezone } = options;
  const uid = getEventIcloudUid(event);
  const summary = buildIcsSummary(event, subjectInfo);
  const description = buildIcsDescription(event, subjectInfo);
  const typeLabel = EVENT_TYPE_LABELS[event.type] || 'Evento';
  const isAllDay = !event.time;

  const lines: string[] = [
    'BEGIN:VEVENT',
    `UID:${escapeIcsText(uid)}`,
    `DTSTAMP:${formatUtcIcsTimestamp(now)}`,
    `CREATED:${formatUtcIcsTimestamp(event.createdAt)}`,
    `LAST-MODIFIED:${formatUtcIcsTimestamp(event.updatedAt)}`,
  ];

  if (isAllDay) {
    const startCompact = event.date.replaceAll('-', '');
    const inclusiveEnd =
      event.endDate && event.endDate >= event.date ? event.endDate : event.date;
    const endCompact = addDaysToIsoDate(inclusiveEnd, 1).replaceAll('-', '');
    lines.push(`DTSTART;VALUE=DATE:${startCompact}`);
    lines.push(`DTEND;VALUE=DATE:${endCompact}`);
    lines.push('X-MICROSOFT-CDO-ALLDAYEVENT:TRUE');
  } else if (useMadridVTimezone && event.time) {
    const startCompact = `${event.date.replaceAll('-', '')}T${event.time.replace(':', '')}00`;
    const endLocal = addMinutesToLocalDateTime(
      event.date,
      event.time,
      DEFAULT_TIMED_DURATION_MINUTES
    );
    const endCompact = `${endLocal.date.replaceAll('-', '')}T${endLocal.time.replace(':', '')}00`;
    lines.push(`DTSTART;TZID=Europe/Madrid:${startCompact}`);
    lines.push(`DTEND;TZID=Europe/Madrid:${endCompact}`);
  } else if (event.time) {
    const startUtc = zonedDateTimeToUtc(event.date, event.time, timezone);
    const endUtc = new Date(startUtc.getTime() + DEFAULT_TIMED_DURATION_MINUTES * 60_000);
    lines.push(`DTSTART:${formatUtcIcsTimestamp(startUtc)}`);
    lines.push(`DTEND:${formatUtcIcsTimestamp(endUtc)}`);
  }

  const isTransparent = event.completed || SCHOOL_CALENDAR_TYPES.has(event.type);

  lines.push(
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `CATEGORIES:DM2A,${escapeIcsText(typeLabel)}`,
    'STATUS:CONFIRMED',
    isTransparent ? 'TRANSP:TRANSPARENT' : 'TRANSP:OPAQUE'
  );

  if (!event.completed && !event.disableAlarm && reminderMinutes > 0) {
    lines.push(
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(summary)}`,
      buildAlarmTrigger(isAllDay, reminderMinutes),
      'END:VALARM'
    );
  }

  lines.push('END:VEVENT');
  return lines;
}

/**
 * Construye un archivo VCALENDAR RFC 5545 listo para enviar por CalDAV a iCloud.
 */
export function buildCalendarEventIcs(
  event: ICloudSyncableEvent,
  options: BuildIcsOptions = {}
): string {
  const timezone = options.timezone?.trim() || DEFAULT_TIMEZONE;
  const reminderMinutes = Math.max(0, Math.floor(options.reminderMinutes ?? 1440));
  const now = options.now ?? new Date();
  const isAllDay = !event.time;
  const useMadridVTimezone = !isAllDay && timezone === DEFAULT_TIMEZONE;

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Horario DM2A//iCloud CalDAV Sync//ES',
    'CALSCALE:GREGORIAN',
  ];

  if (useMadridVTimezone) {
    lines.push(...buildMadridVTimezoneLines());
  }

  lines.push(
    ...buildVEventLines(event, {
      timezone,
      reminderMinutes,
      subjectInfo: options.subjectInfo,
      now,
      useMadridVTimezone,
    })
  );

  lines.push('END:VCALENDAR');

  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}

/**
 * Genera un feed iCalendar (.ics / webcal://) completo con múltiples eventos públicos para suscripción.
 */
export function buildCalendarFeedIcs(
  events: ICloudSyncableEvent[],
  options: BuildFeedIcsOptions = {}
): string {
  const timezone = options.timezone?.trim() || DEFAULT_TIMEZONE;
  const reminderMinutes = Math.max(0, Math.floor(options.reminderMinutes ?? 1440));
  const now = options.now ?? new Date();
  const calendarName = options.calendarName?.trim() || 'Calendario DM2A';
  const calendarDescription =
    options.calendarDescription?.trim() ||
    'Agenda académica compartida de 2º DAM (DM2A)';

  const hasTimedEvents = events.some((ev) => Boolean(ev.time));
  const useMadridVTimezone = hasTimedEvents && timezone === DEFAULT_TIMEZONE;

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Horario DM2A//Suscripcion iCalendar//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
    `X-WR-CALDESC:${escapeIcsText(calendarDescription)}`,
    `X-WR-TIMEZONE:${escapeIcsText(timezone)}`,
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H',
  ];

  if (useMadridVTimezone) {
    lines.push(...buildMadridVTimezoneLines());
  }

  for (const ev of events) {
    const subjectInfo = options.getSubjectInfo ? options.getSubjectInfo(ev.subjectId) : null;
    lines.push(
      ...buildVEventLines(ev, {
        timezone,
        reminderMinutes,
        subjectInfo,
        now,
        useMadridVTimezone: !ev.time ? false : useMadridVTimezone,
      })
    );
  }

  lines.push('END:VCALENDAR');

  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}
