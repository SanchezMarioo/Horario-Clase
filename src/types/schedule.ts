export const SUBJECT_IDS = [
  'sub-multimedia',
  'sub-datos',
  'sub-interfaces',
  'sub-gestion',
  'sub-servicios',
  'sub-ipe',
  'sub-nube',
  'sub-digitalizacion',
  'sub-sostenibilidad',
] as const;

export type SubjectId = (typeof SUBJECT_IDS)[number];

export interface SubjectModule {
  id: SubjectId;
  code: string;
  name: string;
  shortName: string;
  weeklyHours: string;
  totalHours: string;
  maxAbsenceHours: string;
  maxAllowedHours: number;
  tableBadge: string;
}

export interface ScheduleClassItem {
  subjectId: SubjectId;
  title: string;
}

export interface RegularTimeSlot {
  type: 'class';
  time: string;
  period: string;
  classes: {
    monday: ScheduleClassItem;
    tuesday: ScheduleClassItem;
    wednesday: ScheduleClassItem;
    thursday: ScheduleClassItem;
    friday: ScheduleClassItem;
  };
}

export interface BreakTimeSlot {
  type: 'break';
  time: string;
  period: string;
  label: string;
}

export type TimeSlot = RegularTimeSlot | BreakTimeSlot;

export interface FilterItem {
  id: 'all' | SubjectId;
  label: string;
}
