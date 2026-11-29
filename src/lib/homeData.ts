import 'server-only';
import { auth } from '@clerk/nextjs/server';
import { getAdminRole, getReadOnlyVerifiedEmail } from '@/lib/adminAuth';
import { calculateAbsenceStats } from '@/lib/absencesStore';
import { EMPTY_STATS_MAP, statsListToMap } from '@/lib/absenceStats';
import { fetchPublicEvents } from '@/lib/calendarStore';
import { ModuleAbsenceStats } from '@/types/absence';
import { AcademicEvent } from '@/types/calendar';
import { SubjectId } from '@/types/schedule';

export interface PersonalHomeState {
  statsMap: Record<SubjectId, ModuleAbsenceStats>;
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
      isAdmin: false,
      userId: null,
    };
  }

  const userEmail = await getReadOnlyVerifiedEmail(
    userId,
    sessionClaims as Record<string, unknown> | undefined
  );

  const [statsList, role] = await Promise.all([
    calculateAbsenceStats(userId, userEmail),
    userEmail ? getAdminRole(userEmail) : Promise.resolve({ isAdmin: false, isSuper: false }),
  ]);

  return {
    statsMap: statsListToMap(statsList),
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
