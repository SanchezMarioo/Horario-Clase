import 'server-only';
import { auth } from '@clerk/nextjs/server';
import { getAdminRole, getReadOnlyVerifiedEmail } from '@/lib/adminAuth';
import { calculateAbsenceStats, readUserAbsences } from '@/lib/absencesStore';
import { EMPTY_STATS_MAP, statsListToMap } from '@/lib/absenceStats';
import { fetchPublicEvents } from '@/lib/calendarStore';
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

/**
 * Carga pública sin cookies ni sesión para que `/` se sirva desde la Edge CDN (ISR).
 */
export async function loadPublicHomeData(): Promise<HomeDashboardData> {
  const allEvents = await fetchPublicEvents();
  return {
    statsMap: EMPTY_STATS_MAP,
    absences: [],
    allEvents,
    isAdmin: false,
    userId: null,
  };
}

/**
 * Carga exclusivamente el estado personal del usuario autenticado (sin reenviar eventos públicos).
 */
export async function loadPersonalHomeState(): Promise<PersonalHomeState> {
  const { userId, sessionClaims } = await auth();

  if (!userId) {
    return {
      statsMap: EMPTY_STATS_MAP,
      absences: [],
      isAdmin: false,
      userId: null,
    };
  }

  const userEmail = await getReadOnlyVerifiedEmail(
    userId,
    sessionClaims as Record<string, unknown> | undefined
  );

  const [statsList, absences, role] = await Promise.all([
    calculateAbsenceStats(userId, userEmail),
    readUserAbsences(userId, userEmail),
    userEmail ? getAdminRole(userEmail) : Promise.resolve({ isAdmin: false, isSuper: false }),
  ]);

  return {
    statsMap: statsListToMap(statsList),
    absences,
    isAdmin: role.isAdmin,
    userId,
  };
}

/**
 * Carga completa del estado inicial (eventos públicos + datos personales si hay sesión).
 */
export async function loadHomeDashboardData(): Promise<HomeDashboardData> {
  const [publicData, personalState] = await Promise.all([
    loadPublicHomeData(),
    loadPersonalHomeState(),
  ]);

  return {
    ...publicData,
    ...personalState,
  };
}
