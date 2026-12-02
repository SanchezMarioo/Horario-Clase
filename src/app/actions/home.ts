'use server';

import { auth } from '@clerk/nextjs/server';
import { runAction } from '@/lib/actionErrors';
import { checkCallerRateLimit } from '@/lib/rateLimit';
import { loadPersonalHomeState } from '@/lib/homeData';
import type { ActionResult } from '@/types/actions';
import type { PersonalHomeState } from '@/types/home';

/**
 * Server Action ligera para hidratar únicamente faltas y rol tras servir `/` desde caché/ISR.
 */
export async function getMyHomeStateAction(): Promise<ActionResult<PersonalHomeState>> {
  return runAction(async () => {
    const { userId } = await auth();
    await checkCallerRateLimit('home:state', userId ?? null, 60, 60_000);

    return loadPersonalHomeState();
  }, 'Error al cargar tus estadísticas');
}
