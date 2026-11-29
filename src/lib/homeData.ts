import 'server-only';
import { auth } from '@clerk/nextjs/server';
import { getAdminRole, getReadOnlyVerifiedEmail } from '@/lib/adminAuth';
import { calculateAbsenceStats } from '@/lib/absencesStore';
import { EMPTY_STATS_MAP, statsListToMap } from '@/lib/absenceStats';
import { fetchPublicEvents } from '@/lib/calendarStore';
import { ModuleAbsenceStats } from '@/types/absence';
import { AcademicEvent } from '@/types/calendar';
import { SubjectId } from '@/types/schedule';

export interface HomeDashboardData {
  statsMap: Record<SubjectId, ModuleAbsenceStats>;
  allEvents: AcademicEvent[];
  isAdmin: boolean;
  userId: string | null;
}

/**
 * Carga el estado inicial de `/` en un solo paso paralelo.
 * Visitantes sin sesión solo leen eventos cacheados en memoria (`EMPTY_STATS_MAP`, 0 consultas de usuario/faltas).
 */
export async function loadHomeDashboardData(): Promise<HomeDashboardData> {
  const { userId, sessionClaims } = await auth();

  if (!userId) {
    const allEvents = await fetchPublicEvents();
    return {
      statsMap: EMPTY_STATS_MAP,
      allEvents,
      isAdmin: false,
      userId: null,
    };
  }

  const [allEvents, userEmail] = await Promise.all([
    fetchPublicEvents(),
    getReadOnlyVerifiedEmail(userId, sessionClaims as Record<string, unknown> | undefined),
  ]);

  const [statsList, role] = await Promise.all([
    calculateAbsenceStats(userId, userEmail),
    userEmail ? getAdminRole(userEmail) : Promise.resolve({ isAdmin: false, isSuper: false }),
  ]);

  return {
    statsMap: statsListToMap(statsList),
    allEvents,
    isAdmin: role.isAdmin,
    userId,
  };
}
