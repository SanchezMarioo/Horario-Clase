import { SubjectModule, TimeSlot, FilterItem, SubjectId } from '@/types/schedule';

const TECHNICAL_STYLES = {
  textColor: 'text-[#ece8df]',
  bgColor: 'bg-[#151816]',
  borderColor: 'border-[rgba(236,232,223,0.14)]',
  hoverBorder: 'hover:border-[rgba(236,232,223,0.32)]',
  borderTopColor: 'bg-[#686e66]',
  badgeBg: 'bg-[#0a0c0b] text-[#a1a79e] border-[rgba(236,232,223,0.16)]',
  glowClass: 'ring-1 ring-[#5bb5d5]',
};

export const SUBJECT_MODULES: SubjectModule[] = [
  {
    id: 'sub-multimedia',
    code: 'PMDM',
    name: 'Progr. Multimedia y Móviles',
    shortName: 'Móviles',
    filterLabel: 'PMDM · Móviles',
    weeklyHours: '6h/sem',
    totalHours: '198h',
    maxAbsenceHours: '23,76h (~24h)',
    tableBadge: 'Máx 24h',
    styles: TECHNICAL_STYLES,
  },
  {
    id: 'sub-datos',
    code: 'AD',
    name: 'Acceso a Datos',
    shortName: 'Datos',
    filterLabel: 'AD · Datos',
    weeklyHours: '5h/sem',
    totalHours: '165h',
    maxAbsenceHours: '19,80h (~20h)',
    tableBadge: 'Máx 20h',
    styles: TECHNICAL_STYLES,
  },
  {
    id: 'sub-interfaces',
    code: 'DI',
    name: 'Desarrollo de Interfaces',
    shortName: 'Interfaces',
    filterLabel: 'DI · Interfaces',
    weeklyHours: '5h/sem',
    totalHours: '165h',
    maxAbsenceHours: '19,80h (~20h)',
    tableBadge: 'Máx 20h',
    styles: TECHNICAL_STYLES,
  },
  {
    id: 'sub-gestion',
    code: 'SGE',
    name: 'Sistemas de Gestión Empresarial',
    shortName: 'SGE',
    filterLabel: 'SGE · Gestión',
    weeklyHours: '5h/sem',
    totalHours: '165h',
    maxAbsenceHours: '19,80h (~20h)',
    tableBadge: 'Máx 20h',
    styles: TECHNICAL_STYLES,
  },
  {
    id: 'sub-servicios',
    code: 'PSP',
    name: 'Progr. Servicios y Procesos',
    shortName: 'Procesos',
    filterLabel: 'PSP · Procesos',
    weeklyHours: '2h/sem',
    totalHours: '66h',
    maxAbsenceHours: '7,92h (~8h)',
    tableBadge: 'Máx 8h',
    styles: TECHNICAL_STYLES,
  },
  {
    id: 'sub-ipe',
    code: 'IPE2',
    name: 'Itin. Pers. Empleabilidad II',
    shortName: 'Empleabilidad',
    filterLabel: 'IPE2 · Empleabilidad',
    weeklyHours: '2h/sem',
    totalHours: '68h',
    maxAbsenceHours: '8,16h (~8h)',
    tableBadge: 'Máx 8h',
    styles: TECHNICAL_STYLES,
  },
  {
    id: 'sub-nube',
    code: 'CN',
    name: 'Computación en la Nube',
    shortName: 'Nube',
    filterLabel: 'CN · Nube',
    weeklyHours: '3h/sem',
    totalHours: '54h',
    maxAbsenceHours: '6,48h (~6h)',
    tableBadge: 'Máx 6h',
    styles: TECHNICAL_STYLES,
  },
  {
    id: 'sub-digitalizacion',
    code: 'DASP',
    name: 'Dig. Apl. Sectores Productivos',
    shortName: 'Digitalización',
    filterLabel: 'DASP · Digitalización',
    weeklyHours: '1h/sem',
    totalHours: '34h',
    maxAbsenceHours: '4,08h (~4h)',
    tableBadge: 'Máx 4h',
    styles: TECHNICAL_STYLES,
  },
  {
    id: 'sub-sostenibilidad',
    code: 'SASP',
    name: 'Sostenibilidad Apl. Sist. Prod.',
    shortName: 'Sostenibilidad',
    filterLabel: 'SASP · Sostenibilidad',
    weeklyHours: '1h/sem',
    totalHours: '34h',
    maxAbsenceHours: '4,08h (~4h)',
    tableBadge: 'Máx 4h',
    styles: TECHNICAL_STYLES,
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
  // 08:30 - 09:20
  {
    type: 'class',
    time: '08:30 – 09:20',
    period: '1ª Hora',
    classes: {
      monday: {
        subjectId: 'sub-nube',
        title: 'Computación en la nube',
        badge: '⚠️ Máx 6h',
      },
      tuesday: {
        subjectId: 'sub-interfaces',
        title: 'Desarrollo de interfaces',
        badge: '⚠️ Máx 20h',
      },
      wednesday: {
        subjectId: 'sub-multimedia',
        title: 'Progr. Multim. y Móviles',
        badge: '⚠️ Máx 24h',
      },
      thursday: {
        subjectId: 'sub-multimedia',
        title: 'Progr. Multim. y Móviles',
        badge: '⚠️ Máx 24h',
      },
      friday: {
        subjectId: 'sub-gestion',
        title: 'Sis. Ges. Empresarial',
        badge: '⚠️ Máx 20h',
      },
    },
  },
  // 09:20 - 10:10
  {
    type: 'class',
    time: '09:20 – 10:10',
    period: '2ª Hora',
    classes: {
      monday: {
        subjectId: 'sub-ipe',
        title: 'Itin. pers. empleab. II',
        badge: '⚠️ Máx 8h',
      },
      tuesday: {
        subjectId: 'sub-interfaces',
        title: 'Desarrollo de interfaces',
        badge: '⚠️ Máx 20h',
      },
      wednesday: {
        subjectId: 'sub-multimedia',
        title: 'Progr. Multim. y Móviles',
        badge: '⚠️ Máx 24h',
      },
      thursday: {
        subjectId: 'sub-multimedia',
        title: 'Progr. Multim. y Móviles',
        badge: '⚠️ Máx 24h',
      },
      friday: {
        subjectId: 'sub-gestion',
        title: 'Sis. Ges. Empresarial',
        badge: '⚠️ Máx 20h',
      },
    },
  },
  // 10:10 - 10:35 - RECREO 1
  {
    type: 'break',
    time: '10:10 – 10:35',
    period: 'Pausa',
    label: '☕ R E C R E O',
    icon: '☕',
  },
  // 10:35 - 11:25
  {
    type: 'class',
    time: '10:35 – 11:25',
    period: '3ª Hora',
    classes: {
      monday: {
        subjectId: 'sub-gestion',
        title: 'Sis. Ges. Empresarial',
        badge: '⚠️ Máx 20h',
      },
      tuesday: {
        subjectId: 'sub-nube',
        title: 'Computación en la nube',
        badge: '⚠️ Máx 6h',
      },
      wednesday: {
        subjectId: 'sub-ipe',
        title: 'Itin. pers. empleab. II',
        badge: '⚠️ Máx 8h',
      },
      thursday: {
        subjectId: 'sub-digitalizacion',
        title: 'Dig. apl. sec. prod.',
        badge: '⚠️ Máx 4h',
      },
      friday: {
        subjectId: 'sub-multimedia',
        title: 'Progr. Multim. y Móviles',
        badge: '⚠️ Máx 24h',
      },
    },
  },
  // 11:25 - 12:15
  {
    type: 'class',
    time: '11:25 – 12:15',
    period: '4ª Hora',
    classes: {
      monday: {
        subjectId: 'sub-datos',
        title: 'Acceso a datos',
        badge: '⚠️ Máx 20h',
      },
      tuesday: {
        subjectId: 'sub-nube',
        title: 'Computación en la nube',
        badge: '⚠️ Máx 6h',
      },
      wednesday: {
        subjectId: 'sub-interfaces',
        title: 'Desarrollo de interfaces',
        badge: '⚠️ Máx 20h',
      },
      thursday: {
        subjectId: 'sub-datos',
        title: 'Acceso a datos',
        badge: '⚠️ Máx 20h',
      },
      friday: {
        subjectId: 'sub-multimedia',
        title: 'Progr. Multim. y Móviles',
        badge: '⚠️ Máx 24h',
      },
    },
  },
  // 12:15 - 12:40 - RECREO 2
  {
    type: 'break',
    time: '12:15 – 12:40',
    period: 'Pausa',
    label: '🥪 R E C R E O',
    icon: '🥪',
  },
  // 12:40 - 13:30
  {
    type: 'class',
    time: '12:40 – 13:30',
    period: '5ª Hora',
    classes: {
      monday: {
        subjectId: 'sub-datos',
        title: 'Acceso a datos',
        badge: '⚠️ Máx 20h',
      },
      tuesday: {
        subjectId: 'sub-gestion',
        title: 'Sis. Ges. Empresarial',
        badge: '⚠️ Máx 20h',
      },
      wednesday: {
        subjectId: 'sub-datos',
        title: 'Acceso a datos',
        badge: '⚠️ Máx 20h',
      },
      thursday: {
        subjectId: 'sub-servicios',
        title: 'Program. Serv. y Procesos',
        badge: '⚠️ Máx 8h',
      },
      friday: {
        subjectId: 'sub-interfaces',
        title: 'Desarrollo de interfaces',
        badge: '⚠️ Máx 20h',
      },
    },
  },
  // 13:30 - 14:20
  {
    type: 'class',
    time: '13:30 – 14:20',
    period: '6ª Hora',
    classes: {
      monday: {
        subjectId: 'sub-sostenibilidad',
        title: 'Sostenib. apl. sist. prod.',
        badge: '⚠️ Máx 4h',
      },
      tuesday: {
        subjectId: 'sub-gestion',
        title: 'Sis. Ges. Empresarial',
        badge: '⚠️ Máx 20h',
      },
      wednesday: {
        subjectId: 'sub-datos',
        title: 'Acceso a datos',
        badge: '⚠️ Máx 20h',
      },
      thursday: {
        subjectId: 'sub-servicios',
        title: 'Program. Serv. y Procesos',
        badge: '⚠️ Máx 8h',
      },
      friday: {
        subjectId: 'sub-interfaces',
        title: 'Desarrollo de interfaces',
        badge: '⚠️ Máx 20h',
      },
    },
  },
];

export const FILTER_ITEMS: FilterItem[] = [
  { id: 'all', label: 'Todos' },
  { id: 'sub-multimedia', label: 'PMDM' },
  { id: 'sub-datos', label: 'AD' },
  { id: 'sub-interfaces', label: 'DI' },
  { id: 'sub-gestion', label: 'SGE' },
  { id: 'sub-nube', label: 'CN' },
  { id: 'sub-servicios', label: 'PSP' },
  { id: 'sub-ipe', label: 'IPE2' },
  { id: 'sub-digitalizacion', label: 'DASP' },
  { id: 'sub-sostenibilidad', label: 'SASP' },
];
