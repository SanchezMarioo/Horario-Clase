import { SubjectModule, TimeSlot, FilterItem, SubjectId } from '@/types/schedule';
import { isValidCalendarDate } from '@/lib/calendarUtils';

export const SUBJECT_MODULES: SubjectModule[] = [
  {
    id: 'sub-multimedia',
    code: 'PMDM',
    name: 'Progr. Multimedia y Móviles',
    shortName: 'Móviles',
    weeklyHours: '6h/sem',
    totalHours: '198h',
    maxAbsenceHours: '23,76h (~24h)',
    maxAllowedHours: 23.76,
    tableBadge: 'Máx 24h',
  },
  {
    id: 'sub-datos',
    code: 'AD',
    name: 'Acceso a Datos',
    shortName: 'Datos',
    weeklyHours: '5h/sem',
    totalHours: '165h',
    maxAbsenceHours: '19,80h (~20h)',
    maxAllowedHours: 19.8,
    tableBadge: 'Máx 20h',
  },
  {
    id: 'sub-interfaces',
    code: 'DI',
    name: 'Desarrollo de Interfaces',
    shortName: 'Interfaces',
    weeklyHours: '5h/sem',
    totalHours: '165h',
    maxAbsenceHours: '19,80h (~20h)',
    maxAllowedHours: 19.8,
    tableBadge: 'Máx 20h',
  },
  {
    id: 'sub-gestion',
    code: 'SGE',
    name: 'Sistemas de Gestión Empresarial',
    shortName: 'SGE',
    weeklyHours: '5h/sem',
    totalHours: '165h',
    maxAbsenceHours: '19,80h (~20h)',
    maxAllowedHours: 19.8,
    tableBadge: 'Máx 20h',
  },
  {
    id: 'sub-servicios',
    code: 'PSP',
    name: 'Progr. Servicios y Procesos',
    shortName: 'Procesos',
    weeklyHours: '2h/sem',
    totalHours: '66h',
    maxAbsenceHours: '7,92h (~8h)',
    maxAllowedHours: 7.92,
    tableBadge: 'Máx 8h',
  },
  {
    id: 'sub-ipe',
    code: 'IPE2',
    name: 'Itin. Pers. Empleabilidad II',
    shortName: 'Empleabilidad',
    weeklyHours: '2h/sem',
    totalHours: '68h',
    maxAbsenceHours: '8,16h (~8h)',
    maxAllowedHours: 8.16,
    tableBadge: 'Máx 8h',
  },
  {
    id: 'sub-nube',
    code: 'CN',
    name: 'Computación en la Nube',
    shortName: 'Nube',
    weeklyHours: '3h/sem',
    totalHours: '54h',
    maxAbsenceHours: '6,48h (~6h)',
    maxAllowedHours: 6.48,
    tableBadge: 'Máx 6h',
  },
  {
    id: 'sub-digitalizacion',
    code: 'DASP',
    name: 'Dig. Apl. Sectores Productivos',
    shortName: 'Digitalización',
    weeklyHours: '1h/sem',
    totalHours: '34h',
    maxAbsenceHours: '4,08h (~4h)',
    maxAllowedHours: 4.08,
    tableBadge: 'Máx 4h',
  },
  {
    id: 'sub-sostenibilidad',
    code: 'SASP',
    name: 'Sostenibilidad Apl. Sist. Prod.',
    shortName: 'Sostenibilidad',
    weeklyHours: '1h/sem',
    totalHours: '34h',
    maxAbsenceHours: '4,08h (~4h)',
    maxAllowedHours: 4.08,
    tableBadge: 'Máx 4h',
  },
];

export const SUBJECT_MAP: Record<SubjectId, SubjectModule> = SUBJECT_MODULES.reduce(
  (acc, mod) => {
    acc[mod.id] = mod;
    return acc;
  },
  {} as Record<SubjectId, SubjectModule>
);

export const SCHEDULE_TIME_SLOTS: TimeSlot[] = [
  {
    type: 'class',
    time: '08:30 – 09:20',
    period: '1ª Hora',
    classes: {
      monday: { subjectId: 'sub-nube', title: 'Computación en la nube' },
      tuesday: { subjectId: 'sub-interfaces', title: 'Desarrollo de interfaces' },
      wednesday: { subjectId: 'sub-multimedia', title: 'Progr. Multim. y Móviles' },
      thursday: { subjectId: 'sub-multimedia', title: 'Progr. Multim. y Móviles' },
      friday: { subjectId: 'sub-gestion', title: 'Sis. Ges. Empresarial' },
    },
  },
  {
    type: 'class',
    time: '09:20 – 10:10',
    period: '2ª Hora',
    classes: {
      monday: { subjectId: 'sub-ipe', title: 'Itin. pers. empleab. II' },
      tuesday: { subjectId: 'sub-interfaces', title: 'Desarrollo de interfaces' },
      wednesday: { subjectId: 'sub-multimedia', title: 'Progr. Multim. y Móviles' },
      thursday: { subjectId: 'sub-multimedia', title: 'Progr. Multim. y Móviles' },
      friday: { subjectId: 'sub-gestion', title: 'Sis. Ges. Empresarial' },
    },
  },
  {
    type: 'break',
    time: '10:10 – 10:35',
    period: 'Pausa',
    label: 'Recreo · 25 min',
  },
  {
    type: 'class',
    time: '10:35 – 11:25',
    period: '3ª Hora',
    classes: {
      monday: { subjectId: 'sub-gestion', title: 'Sis. Ges. Empresarial' },
      tuesday: { subjectId: 'sub-nube', title: 'Computación en la nube' },
      wednesday: { subjectId: 'sub-ipe', title: 'Itin. pers. empleab. II' },
      thursday: { subjectId: 'sub-digitalizacion', title: 'Dig. apl. sec. prod.' },
      friday: { subjectId: 'sub-multimedia', title: 'Progr. Multim. y Móviles' },
    },
  },
  {
    type: 'class',
    time: '11:25 – 12:15',
    period: '4ª Hora',
    classes: {
      monday: { subjectId: 'sub-datos', title: 'Acceso a datos' },
      tuesday: { subjectId: 'sub-nube', title: 'Computación en la nube' },
      wednesday: { subjectId: 'sub-interfaces', title: 'Desarrollo de interfaces' },
      thursday: { subjectId: 'sub-datos', title: 'Acceso a datos' },
      friday: { subjectId: 'sub-multimedia', title: 'Progr. Multim. y Móviles' },
    },
  },
  {
    type: 'break',
    time: '12:15 – 12:40',
    period: 'Pausa',
    label: 'Recreo · 25 min',
  },
  {
    type: 'class',
    time: '12:40 – 13:30',
    period: '5ª Hora',
    classes: {
      monday: { subjectId: 'sub-datos', title: 'Acceso a datos' },
      tuesday: { subjectId: 'sub-gestion', title: 'Sis. Ges. Empresarial' },
      wednesday: { subjectId: 'sub-datos', title: 'Acceso a datos' },
      thursday: { subjectId: 'sub-servicios', title: 'Program. Serv. y Procesos' },
      friday: { subjectId: 'sub-interfaces', title: 'Desarrollo de interfaces' },
    },
  },
  {
    type: 'class',
    time: '13:30 – 14:20',
    period: '6ª Hora',
    classes: {
      monday: { subjectId: 'sub-sostenibilidad', title: 'Sostenib. apl. sist. prod.' },
      tuesday: { subjectId: 'sub-gestion', title: 'Sis. Ges. Empresarial' },
      wednesday: { subjectId: 'sub-datos', title: 'Acceso a datos' },
      thursday: { subjectId: 'sub-servicios', title: 'Program. Serv. y Procesos' },
      friday: { subjectId: 'sub-interfaces', title: 'Desarrollo de interfaces' },
    },
  },
];

export const FILTER_ITEMS: FilterItem[] = [
  { id: 'all', label: 'Todos' },
  ...SUBJECT_MODULES.map((mod) => ({ id: mod.id, label: mod.code })),
];

export interface DayScheduleSubjectHours {
  subjectId: SubjectId;
  hours: number;
}

export interface DayScheduleBreakdown {
  dayKey: 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | null;
  dayLabel: string;
  items: DayScheduleSubjectHours[];
  totalHours: number;
}

const WEEKDAY_KEYS: Record<number, { key: DayScheduleBreakdown['dayKey']; label: string }> = {
  0: { key: null, label: 'Domingo' },
  1: { key: 'monday', label: 'Lunes' },
  2: { key: 'tuesday', label: 'Martes' },
  3: { key: 'wednesday', label: 'Miércoles' },
  4: { key: 'thursday', label: 'Jueves' },
  5: { key: 'friday', label: 'Viernes' },
  6: { key: null, label: 'Sábado' },
};

/**
 * Calcula las asignaturas y horas lectivas correspondientes a una fecha (YYYY-MM-DD).
 */
export function getScheduleBreakdownForDate(dateStr: string): DayScheduleBreakdown {
  if (!isValidCalendarDate(dateStr)) {
    return { dayKey: null, dayLabel: 'Fecha inválida', items: [], totalHours: 0 };
  }

  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const dayInfo = WEEKDAY_KEYS[dt.getDay()] ?? { key: null, label: 'Fin de semana' };

  if (!dayInfo.key) {
    return { dayKey: null, dayLabel: dayInfo.label, items: [], totalHours: 0 };
  }

  const hoursMap = new Map<SubjectId, number>();
  for (const slot of SCHEDULE_TIME_SLOTS) {
    if (slot.type !== 'class') continue;
    const entry = slot.classes[dayInfo.key];
    if (!entry) continue;
    hoursMap.set(entry.subjectId, (hoursMap.get(entry.subjectId) ?? 0) + 1);
  }

  const items: DayScheduleSubjectHours[] = Array.from(hoursMap.entries()).map(
    ([subjectId, hours]) => ({ subjectId, hours })
  );
  const totalHours = items.reduce((sum, item) => sum + item.hours, 0);

  return {
    dayKey: dayInfo.key,
    dayLabel: dayInfo.label,
    items,
    totalHours,
  };
}
