import 'server-only';
import { auth } from '@clerk/nextjs/server';
import { getAdminRole, getReadOnlyVerifiedEmail } from '@/lib/adminAuth';
import { readUserAbsences } from '@/lib/absencesStore';
import {
  calculateModuleStatsFromRecords,
  EMPTY_STATS_MAP,
  statsListToMap,
} from '@/lib/absenceStats';
import { fetchPublicEvents } from '@/lib/calendarStore';
import type { HomeDashboardData, PersonalHomeState } from '@/types/home';

export type { HomeDashboardData, PersonalHomeState };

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

  const [absences, role] = await Promise.all([
    readUserAbsences(userId, userEmail),
    userEmail ? getAdminRole(userEmail) : Promise.resolve({ isAdmin: false, isSuper: false }),
  ]);

  const statsList = calculateModuleStatsFromRecords(absences);

  return {
    statsMap: statsListToMap(statsList),
    absences,
    isAdmin: role.isAdmin,
    userId,
  };
}
