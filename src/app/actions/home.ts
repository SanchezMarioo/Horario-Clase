'use server';

import { auth } from '@clerk/nextjs/server';
import { runAction } from '@/lib/actionErrors';
import { checkRateLimit } from '@/lib/rateLimit';
import { HomeDashboardData, loadHomeDashboardData } from '@/lib/homeData';

/**
 * Server Action consolidada para refrescar toda la vista principal tras cambios de sesión.
 */
export async function getHomeDashboardAction(): Promise<{
  success: boolean;
  data?: HomeDashboardData;
  error?: string;
}> {
  return runAction(async () => {
    const { userId } = await auth();
    if (userId) {
      checkRateLimit(`home:refresh:${userId}`, 60, 60_000);
    }

    return loadHomeDashboardData();
  }, 'Error al actualizar los datos');
}
