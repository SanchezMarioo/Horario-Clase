import { AbsenceRecord, ModuleAbsenceStats } from '@/types/absence';
import { AcademicEvent } from '@/types/calendar';
import { SubjectId } from '@/types/schedule';

export interface PersonalHomeState {
  statsMap: Record<SubjectId, ModuleAbsenceStats>;
  absences: AbsenceRecord[];
  isAdmin: boolean;
  userId: string | null;
}

export interface HomeDashboardData extends PersonalHomeState {
  allEvents: AcademicEvent[];
}
