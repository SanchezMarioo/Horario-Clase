'use server';

import { auth } from '@clerk/nextjs/server';
import { runAction } from '@/lib/actionErrors';
import { checkCallerRateLimit } from '@/lib/rateLimit';
import {
  HomeDashboardData,
  PersonalHomeState,
  loadHomeDashboardData,
  loadPersonalHomeState,
} from '@/lib/homeData';

/**
 * Server Action ligera para hidratar únicamente faltas y rol tras servir `/` desde caché/ISR.
 */
export async function getMyHomeStateAction(): Promise<{
  success: boolean;
  data?: PersonalHomeState;
  error?: string;
}> {
  return runAction(async () => {
    const { userId } = await auth();
    await checkCallerRateLimit('home:state', userId ?? null, 60, 60_000);

    return loadPersonalHomeState();
  }, 'Error al cargar tus estadísticas');
}

/**
 * Server Action consolidada para refrescar eventos públicos + datos personales.
 */
export async function getHomeDashboardAction(): Promise<{
  success: boolean;
  data?: HomeDashboardData;
  error?: string;
}> {
  return runAction(async () => {
    const { userId } = await auth();
    await checkCallerRateLimit('home:refresh', userId ?? null, 60, 60_000);

    return loadHomeDashboardData();
  }, 'Error al actualizar los datos');
}
