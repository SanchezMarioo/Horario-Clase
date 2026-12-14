import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysToIsoDate,
  addMinutesToLocalDateTime,
  buildCalendarEventIcs,
  buildCalendarFeedIcs,
  escapeIcsText,
  foldIcsLine,
  getEventIcloudFilename,
  getEventIcloudUid,
  zonedDateTimeToUtc,
} from './icloudCalendarIcs';

test('getEventIcloudUid and filename produce safe deterministic identifiers', () => {
  const uid = getEventIcloudUid({ id: 'cm4abc123', icloudUid: null });
  assert.equal(uid, 'dm2a-cm4abc123@horario-clase');
  assert.equal(getEventIcloudFilename(uid), 'dm2a-cm4abc123@horario-clase.ics');

  const customUid = getEventIcloudUid({ id: 'cm4abc123', icloudUid: 'custom-uid@test' });
  assert.equal(customUid, 'custom-uid@test');
});

test('escapeIcsText neutralizes RFC 5545 delimiters and CRLF injection', () => {
  const dirty = 'Temario; unidad 1, 2\\3\r\nSUMMARY:Falso\u0007';
  assert.equal(escapeIcsText(dirty), 'Temario\\; unidad 1\\, 2\\\\3\\nSUMMARY:Falso');
});

test('foldIcsLine folds UTF-8 lines at <= 75 bytes without splitting characters', () => {
  const longText = `SUMMARY:${'Áéíóúñ '.repeat(20)}`;
  const folded = foldIcsLine(longText);
  const parts = folded.split('\r\n');
  assert.ok(parts.length > 1);
  const encoder = new TextEncoder();
  for (const part of parts) {
    assert.ok(encoder.encode(part).length <= 75, `Line exceeded 75 bytes: ${part}`);
  }
  assert.equal(parts.slice(1).every((p) => p.startsWith(' ')), true);
  assert.equal(folded.replace(/\r\n /g, ''), longText);
});

test('addDaysToIsoDate and addMinutesToLocalDateTime handle month/year/midnight boundaries', () => {
  assert.equal(addDaysToIsoDate('2026-12-31', 1), '2027-01-01');
  assert.equal(addDaysToIsoDate('2026-03-29', 1), '2026-03-30');
  assert.deepEqual(addMinutesToLocalDateTime('2026-12-18', '23:30', 60), {
    date: '2026-12-19',
    time: '00:30',
  });
});

test('zonedDateTimeToUtc respects Europe/Madrid CET (+1) and CEST (+2)', () => {
  const winter = zonedDateTimeToUtc('2026-12-18', '09:20', 'Europe/Madrid');
  assert.equal(winter.toISOString(), '2026-12-18T08:20:00.000Z');

  const summer = zonedDateTimeToUtc('2026-06-15', '09:20', 'Europe/Madrid');
  assert.equal(summer.toISOString(), '2026-06-15T07:20:00.000Z');
});

test('buildCalendarEventIcs generates valid all-day exam VEVENT with 09:00 day-before alarm', () => {
  const ics = buildCalendarEventIcs(
    {
      id: 'ev1',
      title: 'Parcial Jetpack Compose',
      type: 'exam',
      subjectId: 'sub-multimedia',
      date: '2026-12-18',
      time: null,
      description: 'Temas 1 al 4\nAula 204',
      priority: 'high',
      completed: false,
      isOfficial: true,
      createdAt: new Date('2026-12-10T10:00:00.000Z'),
      updatedAt: new Date('2026-12-11T12:00:00.000Z'),
    },
    {
      timezone: 'Europe/Madrid',
      reminderMinutes: 1440,
      subjectInfo: { code: 'PMDM', name: 'Progr. Multimedia y Móviles' },
      now: new Date('2026-12-14T20:00:00.000Z'),
    }
  );

  assert.ok(ics.endsWith('\r\n'));
  const unfolded = ics.replace(/\r\n /g, '');
  assert.match(unfolded, /UID:dm2a-ev1@horario-clase/);
  assert.match(unfolded, /DTSTART;VALUE=DATE:20261218/);
  assert.match(unfolded, /DTEND;VALUE=DATE:20261219/);
  assert.match(unfolded, /SUMMARY:\[PMDM\] Examen · Parcial Jetpack Compose/);
  assert.match(unfolded, /TRIGGER:-PT15H/);
  assert.match(unfolded, /TRANSP:OPAQUE/);
  assert.doesNotMatch(unfolded, /BEGIN:VTIMEZONE/);
});

test('buildCalendarEventIcs generates timed exam VEVENT with VTIMEZONE and omits alarm when completed', () => {
  const timedIcs = buildCalendarEventIcs(
    {
      id: 'ev2',
      title: 'Examen Acceso a Datos',
      type: 'exam',
      subjectId: 'sub-datos',
      date: '2026-12-20',
      time: '09:20',
      description: null,
      priority: 'medium',
      completed: false,
      isOfficial: true,
      createdAt: new Date('2026-12-10T10:00:00.000Z'),
      updatedAt: new Date('2026-12-10T10:00:00.000Z'),
    },
    {
      timezone: 'Europe/Madrid',
      reminderMinutes: 60,
      subjectInfo: { code: 'AD', name: 'Acceso a Datos' },
      now: new Date('2026-12-14T20:00:00.000Z'),
    }
  );

  const unfoldedTimed = timedIcs.replace(/\r\n /g, '');
  assert.match(unfoldedTimed, /BEGIN:VTIMEZONE/);
  assert.match(unfoldedTimed, /DTSTART;TZID=Europe\/Madrid:20261220T092000/);
  assert.match(unfoldedTimed, /DTEND;TZID=Europe\/Madrid:20261220T102000/);
  assert.match(unfoldedTimed, /SUMMARY:\[AD\] Examen Acceso a Datos/);
  assert.match(unfoldedTimed, /TRIGGER:-PT60M/);

  const completedIcs = buildCalendarEventIcs(
    {
      id: 'ev2',
      title: 'Examen Acceso a Datos',
      type: 'exam',
      subjectId: 'sub-datos',
      date: '2026-12-20',
      time: '09:20',
      description: null,
      priority: 'medium',
      completed: true,
      isOfficial: true,
      createdAt: new Date('2026-12-10T10:00:00.000Z'),
      updatedAt: new Date('2026-12-10T10:00:00.000Z'),
    },
    {
      timezone: 'Europe/Madrid',
      reminderMinutes: 60,
      subjectInfo: { code: 'AD', name: 'Acceso a Datos' },
    }
  );

  assert.doesNotMatch(completedIcs, /BEGIN:VALARM/);
  assert.match(completedIcs, /TRANSP:TRANSPARENT/);
  assert.match(completedIcs, /SUMMARY:✓ \[AD\] Examen Acceso a Datos/);
});

test('buildCalendarFeedIcs generates multi-event feed with single VTIMEZONE and PUBLISH headers', () => {
  const feed = buildCalendarFeedIcs(
    [
      {
        id: 'f1',
        title: 'Examen SGE',
        type: 'exam',
        subjectId: 'sub-gestion',
        date: '2026-12-18',
        time: null,
        description: null,
        priority: 'high',
        completed: false,
        isOfficial: true,
        createdAt: new Date('2026-12-10T10:00:00.000Z'),
        updatedAt: new Date('2026-12-10T10:00:00.000Z'),
      },
      {
        id: 'f2',
        title: 'Entrega Interfaces',
        type: 'assignment',
        subjectId: 'sub-interfaces',
        date: '2026-12-21',
        time: '11:25',
        description: 'Subir ZIP a Moodle',
        priority: 'medium',
        completed: false,
        isOfficial: false,
        createdAt: new Date('2026-12-11T10:00:00.000Z'),
        updatedAt: new Date('2026-12-11T10:00:00.000Z'),
      },
    ],
    {
      calendarName: 'Calendario DM2A',
      timezone: 'Europe/Madrid',
      reminderMinutes: 1440,
      getSubjectInfo: (id) =>
        id === 'sub-gestion'
          ? { code: 'SGE', name: 'Sistemas de Gestión Empresarial' }
          : { code: 'DI', name: 'Desarrollo de Interfaces' },
      now: new Date('2026-12-14T20:00:00.000Z'),
    }
  );

  const unfolded = feed.replace(/\r\n /g, '');
  assert.match(unfolded, /METHOD:PUBLISH/);
  assert.match(unfolded, /X-WR-CALNAME:Calendario DM2A/);
  assert.equal((unfolded.match(/BEGIN:VTIMEZONE/g) ?? []).length, 1);
  assert.equal((unfolded.match(/BEGIN:VEVENT/g) ?? []).length, 2);
  assert.match(unfolded, /SUMMARY:\[SGE\] Examen SGE/);
  assert.match(unfolded, /SUMMARY:\[DI\] Tarea · Entrega Interfaces/);
});

test('buildCalendarFeedIcs emits valid empty VCALENDAR when there are zero events', () => {
  const emptyFeed = buildCalendarFeedIcs([], { calendarName: 'Exámenes DM2A' });
  assert.match(emptyFeed, /BEGIN:VCALENDAR/);
  assert.match(emptyFeed, /X-WR-CALNAME:Exámenes DM2A/);
  assert.match(emptyFeed, /END:VCALENDAR/);
  assert.doesNotMatch(emptyFeed, /BEGIN:VEVENT/);
  assert.doesNotMatch(emptyFeed, /BEGIN:VTIMEZONE/);
});

test('buildCalendarFeedIcs supports multi-day vacation spans and disableAlarm without VALARM', () => {
  const feed = buildCalendarFeedIcs(
    [
      {
        id: 'school-navidad-2026',
        title: 'Vacaciones de Navidad',
        type: 'vacation',
        subjectId: 'general',
        date: '2026-12-23',
        endDate: '2027-01-10',
        time: null,
        description: 'Del 23 dic al 10 ene.',
        priority: 'medium',
        completed: false,
        isOfficial: true,
        disableAlarm: true,
        createdAt: new Date('2026-09-01T08:00:00.000Z'),
        updatedAt: new Date('2026-09-01T08:00:00.000Z'),
      },
    ],
    { calendarName: 'Calendario DM2A', reminderMinutes: 1440 }
  );

  const unfolded = feed.replace(/\r\n /g, '');
  assert.match(unfolded, /DTSTART;VALUE=DATE:20261223/);
  assert.match(unfolded, /DTEND;VALUE=DATE:20270111/);
  assert.match(unfolded, /SUMMARY:\[DM2A\] Vacaciones · Vacaciones de Navidad/);
  assert.match(unfolded, /TRANSP:TRANSPARENT/);
  assert.doesNotMatch(unfolded, /BEGIN:VALARM/);
});

test('buildCalendarEventIcs generates multi-day vacation VEVENT for CalDAV PUT without VALARM', () => {
  const ics = buildCalendarEventIcs(
    {
      id: 'school-navidad-2026',
      title: 'Vacaciones de Navidad',
      type: 'vacation',
      subjectId: 'general',
      date: '2026-12-23',
      endDate: '2027-01-10',
      time: null,
      description: 'Vacaciones escolares del 23 de diciembre al 10 de enero.',
      priority: 'medium',
      completed: false,
      isOfficial: true,
      disableAlarm: true,
      createdAt: new Date('2026-09-01T08:00:00.000Z'),
      updatedAt: new Date('2026-09-01T08:00:00.000Z'),
      icloudUid: 'dm2a-school-navidad-2026@horario-clase',
    },
    { timezone: 'Europe/Madrid', reminderMinutes: 0 }
  );

  const unfolded = ics.replace(/\r\n /g, '');
  assert.match(unfolded, /UID:dm2a-school-navidad-2026@horario-clase/);
  assert.match(unfolded, /DTSTART;VALUE=DATE:20261223/);
  assert.match(unfolded, /DTEND;VALUE=DATE:20270111/);
  assert.match(unfolded, /SUMMARY:\[DM2A\] Vacaciones · Vacaciones de Navidad/);
  assert.doesNotMatch(unfolded, /BEGIN:VALARM/);
});
