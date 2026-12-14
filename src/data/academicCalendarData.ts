import type { ICloudSyncableEvent } from '@/lib/icloudCalendarIcs';

export type SchoolDayKind = 'holiday' | 'non-teaching' | 'vacation' | 'milestone';

export interface SchoolCalendarEntry {
  id: string;
  kind: SchoolDayKind;
  title: string;
  shortLabel: string;
  description: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD (inclusive)
}

/**
 * Calendario escolar oficial 2026-2027 (ORDEN EDU/478/2026, Castilla y León)
 * adaptado al inicio de curso de 2º Grado Superior (9 de septiembre de 2026).
 */
export const SCHOOL_CALENDAR_ENTRIES: readonly SchoolCalendarEntry[] = [
  {
    id: 'school-inicio-2026',
    kind: 'milestone',
    title: 'Inicio de curso (2º DAM)',
    shortLabel: 'Inicio curso',
    description: 'Comienzo oficial de las actividades lectivas para 2º de Grado Superior.',
    startDate: '2026-09-09',
    endDate: '2026-09-09',
  },
  {
    id: 'school-pilar-2026',
    kind: 'holiday',
    title: 'Fiesta Nacional de España',
    shortLabel: 'Festivo',
    description: 'Fiesta laboral (12 de octubre). Centro cerrado, día no lectivo.',
    startDate: '2026-10-12',
    endDate: '2026-10-12',
  },
  {
    id: 'school-docente-2026',
    kind: 'non-teaching',
    title: 'Día no lectivo (Día del Docente)',
    shortLabel: 'No lectivo',
    description: 'Día no lectivo del calendario escolar autonómico.',
    startDate: '2026-10-30',
    endDate: '2026-10-30',
  },
  {
    id: 'school-santos-2026',
    kind: 'holiday',
    title: 'Fiesta laboral (Todos los Santos)',
    shortLabel: 'Festivo',
    description: 'Traslado al lunes de la festividad de Todos los Santos.',
    startDate: '2026-11-02',
    endDate: '2026-11-02',
  },
  {
    id: 'school-constitucion-2026',
    kind: 'holiday',
    title: 'Fiesta laboral (Día de la Constitución)',
    shortLabel: 'Festivo',
    description: 'Traslado al lunes del Día de la Constitución Española.',
    startDate: '2026-12-07',
    endDate: '2026-12-07',
  },
  {
    id: 'school-inmaculada-2026',
    kind: 'holiday',
    title: 'Inmaculada Concepción',
    shortLabel: 'Festivo',
    description: 'Fiesta laboral (8 de diciembre).',
    startDate: '2026-12-08',
    endDate: '2026-12-08',
  },
  {
    id: 'school-navidad-2026',
    kind: 'vacation',
    title: 'Vacaciones de Navidad',
    shortLabel: 'Vacaciones',
    description: 'Vacaciones escolares del 23 de diciembre al 10 de enero (regreso a clase el 11 de enero).',
    startDate: '2026-12-23',
    endDate: '2027-01-10',
  },
  {
    id: 'school-carnaval-2027',
    kind: 'non-teaching',
    title: 'Días no lectivos (Carnaval)',
    shortLabel: 'No lectivo',
    description: 'Días no lectivos escolares (lunes 8 y martes 9 de febrero).',
    startDate: '2027-02-08',
    endDate: '2027-02-09',
  },
  {
    id: 'school-semana-santa-2027',
    kind: 'vacation',
    title: 'Vacaciones de Semana Santa',
    shortLabel: 'Vacaciones',
    description: 'Vacaciones escolares del 20 al 30 de marzo (regreso a clase el 31 de marzo).',
    startDate: '2027-03-20',
    endDate: '2027-03-30',
  },
  {
    id: 'school-cyl-2027',
    kind: 'holiday',
    title: 'Día de Castilla y León',
    shortLabel: 'Festivo',
    description: 'Fiesta laboral autonómica (23 de abril).',
    startDate: '2027-04-23',
    endDate: '2027-04-23',
  },
  {
    id: 'school-trabajo-2027',
    kind: 'holiday',
    title: 'Fiesta del Trabajo',
    shortLabel: 'Festivo',
    description: 'Fiesta laboral (1 de mayo).',
    startDate: '2027-05-01',
    endDate: '2027-05-01',
  },
  {
    id: 'school-fin-2027',
    kind: 'milestone',
    title: 'Fin de curso (Ciclos Formativos FP)',
    shortLabel: 'Fin curso',
    description: 'Fin oficial de las actividades lectivas en Ciclos Formativos (17 de junio).',
    startDate: '2027-06-17',
    endDate: '2027-06-17',
  },
];

export const SCHOOL_DAY_KIND_META: Record<
  SchoolDayKind,
  {
    label: string;
    cellBg: string;
    dot: string;
    text: string;
    badgeBg: string;
  }
> = {
  holiday: {
    label: 'Fiesta laboral',
    cellBg: 'bg-[rgba(168,53,36,0.08)] hover:bg-[rgba(168,53,36,0.13)]',
    dot: 'bg-[var(--sig-danger)]',
    text: 'text-[var(--sig-danger)]',
    badgeBg: 'bg-[var(--sig-danger-bg)]',
  },
  'non-teaching': {
    label: 'Día no lectivo',
    cellBg: 'bg-[rgba(135,82,14,0.08)] hover:bg-[rgba(135,82,14,0.13)]',
    dot: 'bg-[var(--sig-warn)]',
    text: 'text-[var(--sig-warn)]',
    badgeBg: 'bg-[var(--sig-warn-bg)]',
  },
  vacation: {
    label: 'Vacaciones escolares',
    cellBg: 'bg-[rgba(46,107,70,0.09)] hover:bg-[rgba(46,107,70,0.14)]',
    dot: 'bg-[var(--sig-ok)]',
    text: 'text-[var(--sig-ok)]',
    badgeBg: 'bg-[var(--sig-ok-bg)]',
  },
  milestone: {
    label: 'Fecha clave del curso',
    cellBg: 'bg-[var(--sig-active-soft)] hover:bg-[var(--sig-active-bg)]',
    dot: 'bg-[var(--sig-active)]',
    text: 'text-[var(--sig-active)]',
    badgeBg: 'bg-[var(--sig-active-bg)]',
  },
};

function expandIsoDateRange(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  const current = new Date(Date.UTC(sy, sm - 1, sd));
  const endMs = Date.UTC(ey, em - 1, ed);

  while (current.getTime() <= endMs) {
    const y = current.getUTCFullYear();
    const m = String(current.getUTCMonth() + 1).padStart(2, '0');
    const d = String(current.getUTCDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${d}`);
    current.setUTCDate(current.getUTCDate() + 1);
  }

  return dates;
}

const SCHOOL_MARKERS_BY_DATE: Map<string, SchoolCalendarEntry[]> = (() => {
  const map = new Map<string, SchoolCalendarEntry[]>();
  for (const entry of SCHOOL_CALENDAR_ENTRIES) {
    for (const dateStr of expandIsoDateRange(entry.startDate, entry.endDate)) {
      const list = map.get(dateStr) ?? [];
      list.push(entry);
      map.set(dateStr, list);
    }
  }
  return map;
})();

/**
 * Devuelve las fiestas, días no lectivos, vacaciones o hitos oficiales de una fecha (YYYY-MM-DD).
 */
export function getSchoolDayMarkersForDate(dateStr: string): SchoolCalendarEntry[] {
  return SCHOOL_MARKERS_BY_DATE.get(dateStr) ?? [];
}

/**
 * Convierte el calendario escolar oficial en eventos compatibles con el feed .ics (sin alarmas).
 */
export function getSchoolCalendarAsFeedEvents(): ICloudSyncableEvent[] {
  const created = new Date('2026-09-01T08:00:00.000Z');
  return SCHOOL_CALENDAR_ENTRIES.map((entry) => ({
    id: entry.id,
    title: entry.title,
    type: entry.kind,
    subjectId: 'general',
    date: entry.startDate,
    endDate: entry.endDate !== entry.startDate ? entry.endDate : null,
    time: null,
    description: entry.description,
    priority: 'medium',
    completed: false,
    isOfficial: true,
    disableAlarm: true,
    createdAt: created,
    updatedAt: created,
    icloudUid: `dm2a-${entry.id}@horario-clase`,
  }));
}
