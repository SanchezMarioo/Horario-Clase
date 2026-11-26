'use server';

import { HomeDashboardData, loadHomeDashboardData } from '@/lib/homeData';

/**
 * Server Action consolidada para refrescar toda la vista principal en 1 sola petición
 * tras añadir/eliminar faltas o eventos (sustituye 4 peticiones separadas).
 */
export async function getHomeDashboardAction(): Promise<{
  success: boolean;
  data?: HomeDashboardData;
  error?: string;
}> {
  try {
    const data = await loadHomeDashboardData();
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Error al actualizar los datos',
    };
  }
}
