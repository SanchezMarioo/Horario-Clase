import { auth } from '@clerk/nextjs/server';
import { getAdminRole, getCachedVerifiedUserEmail } from '@/lib/adminAuth';
import { calculateAbsenceStats } from '@/lib/absencesStore';
import { computeUpcomingEvents, fetchPublicEvents } from '@/lib/calendarStore';
import { ModuleAbsenceStats } from '@/types/absence';
import { AcademicEvent } from '@/types/calendar';
import { SubjectId } from '@/types/schedule';

export interface HomeDashboardData {
  statsMap: Record<SubjectId, ModuleAbsenceStats>;
  allEvents: AcademicEvent[];
  upcomingEvents: AcademicEvent[];
  isAdmin: boolean;
  userId: string | null;
}

/**
 * Carga todo el estado inicial de `/` sin cascadas:
 * - Eventos públicos cacheados en memoria + invalidados al mutar
 * - Correo verificado cacheado por userId (evita esperar a la API de Clerk en serie)
 * - Estadísticas 12% agregadas en SQL (groupBy) + cacheadas con tag
 * - Rol admin en RAM (mapa cacheado)
 */
export async function loadHomeDashboardData(): Promise<HomeDashboardData> {
  const { userId } = await auth();

  const [allEvents, userEmail] = await Promise.all([
    fetchPublicEvents(),
    userId ? getCachedVerifiedUserEmail(userId) : Promise.resolve(null),
  ]);

  const [statsList, role] = await Promise.all([
    userId ? calculateAbsenceStats(userId, false, userEmail) : calculateAbsenceStats(null),
    userEmail ? getAdminRole(userEmail) : Promise.resolve({ isAdmin: false, isSuper: false }),
  ]);

  const statsMap = statsList.reduce((acc, stat) => {
    acc[stat.subjectId] = stat;
    return acc;
  }, {} as Record<SubjectId, ModuleAbsenceStats>);

  const upcomingEvents = computeUpcomingEvents(allEvents, 3);

  return {
    statsMap,
    allEvents,
    upcomingEvents,
    isAdmin: role.isAdmin,
    userId: userId ?? null,
  };
}
