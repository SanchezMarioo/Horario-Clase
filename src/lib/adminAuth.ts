import 'server-only';
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { auth, currentUser } from '@clerk/nextjs/server';
import type { User } from '@clerk/nextjs/server';
import { prisma } from '@/lib/prisma';
import { CACHE_TAGS } from '@/lib/cacheTags';
import { PublicActionError } from '@/lib/actionErrors';
import { checkRateLimit } from '@/lib/rateLimit';
import { sanitizeSingleLineText } from '@/lib/validation';

export interface ActionRateLimit {
  key: string;
  max: number;
  windowMs?: number;
}

/**
 * Extrae el correo electrónico principal de Clerk solo si está verificado.
 */
export function getVerifiedPrimaryEmail(user: User | null | undefined): string | null {
  if (!user) return null;
  const primary = user.primaryEmailAddress;
  if (!primary?.emailAddress) return null;
  if (primary.verification?.status !== 'verified') return null;
  return primary.emailAddress.trim().toLowerCase();
}

export function isEnvSuperAdminEmail(normalizedEmail: string): boolean {
  const envAdmins = process.env.ADMIN_EMAILS;
  if (!envAdmins || envAdmins.trim().length === 0) return false;
  const list = envAdmins
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(normalizedEmail);
}

/**
 * Memoizado por petición para evitar llamadas repetidas a la API de Clerk dentro del mismo request.
 */
export const getCachedCurrentUser = cache(async () => {
  return currentUser();
});

/**
 * Resuelve el correo principal verificado del usuario en la petición actual (sin caché entre peticiones).
 * Usar siempre en `/admin` y en todas las mutaciones o comprobaciones de permisos.
 */
export const getRequestVerifiedEmail = cache(async (): Promise<string | null> => {
  const user = await getCachedCurrentUser();
  return getVerifiedPrimaryEmail(user);
});

/**
 * Lectura del correo verificado exclusivamente para vistas personales no privilegiadas (`/`, `getMyStatsAction`).
 * Usa únicamente `sessionClaims` cuando ya están verificadas o `currentUser()` memoizado en la petición actual.
 */
export const getReadOnlyVerifiedEmail = cache(
  async (
    userId: string,
    sessionClaims?: Record<string, unknown> | null
  ): Promise<string | null> => {
    if (!userId) return null;

    if (
      sessionClaims &&
      sessionClaims.email_verified === true &&
      typeof sessionClaims.email === 'string' &&
      sessionClaims.email.trim().length > 0
    ) {
      return sessionClaims.email.trim().toLowerCase();
    }

    const user = await getCachedCurrentUser();
    if (user?.id !== userId) {
      return null;
    }
    return getVerifiedPrimaryEmail(user);
  }
);

export function resolveUserDisplayName(
  user: User | null | undefined,
  fallback: string
): string {
  const rawName =
    user?.fullName?.trim() ||
    (user?.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : '') ||
    '';
  const sanitized = sanitizeSingleLineText(rawName, 100);
  return sanitized || sanitizeSingleLineText(fallback, 100) || 'Usuario';
}

/**
 * Mapa de administradores en caché compartida para lecturas públicas no privilegiadas (p.ej. `/`).
 */
const getAdminRoleMap = unstable_cache(
  async (): Promise<Record<string, boolean>> => {
    const rows = await prisma.appAdmin.findMany({
      select: { email: true, isSuper: true },
      take: 100,
    });
    const map: Record<string, boolean> = Object.create(null);
    for (const r of rows) {
      map[r.email.trim().toLowerCase()] = Boolean(r.isSuper);
    }
    return map;
  },
  ['app-admin-role-map-v1'],
  {
    revalidate: 300,
    tags: [CACHE_TAGS.admins],
  }
);

/**
 * Consulta O(1) cacheada para pistas de UI en la vista pública (no usar como guardia de seguridad).
 */
export const getAdminRole = cache(
  async (email?: string | null): Promise<{ isAdmin: boolean; isSuper: boolean }> => {
    if (!email) return { isAdmin: false, isSuper: false };
    const normalizedEmail = email.trim().toLowerCase();

    if (isEnvSuperAdminEmail(normalizedEmail)) {
      return { isAdmin: true, isSuper: true };
    }

    try {
      const roleMap = await getAdminRoleMap();
      if (!Object.hasOwn(roleMap, normalizedEmail)) {
        return { isAdmin: false, isSuper: false };
      }
      return { isAdmin: true, isSuper: Boolean(roleMap[normalizedEmail]) };
    } catch (error) {
      console.error('Error verificando rol de administrador:', error);
      return { isAdmin: false, isSuper: false };
    }
  }
);

/**
 * Consulta directa a PostgreSQL sin caché compartida para guardias de seguridad y `/admin`.
 */
export const getFreshAdminRole = cache(
  async (email?: string | null): Promise<{ isAdmin: boolean; isSuper: boolean }> => {
    if (!email) return { isAdmin: false, isSuper: false };
    const normalizedEmail = email.trim().toLowerCase();

    if (isEnvSuperAdminEmail(normalizedEmail)) {
      return { isAdmin: true, isSuper: true };
    }

    const row = await prisma.appAdmin.findFirst({
      where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
      select: { isSuper: true },
    });

    if (!row) {
      return { isAdmin: false, isSuper: false };
    }

    return { isAdmin: true, isSuper: Boolean(row.isSuper) };
  }
);

export async function isUserAdmin(email?: string | null): Promise<boolean> {
  const { isAdmin } = await getFreshAdminRole(email);
  return isAdmin;
}

export async function isUserSuperAdmin(email?: string | null): Promise<boolean> {
  const { isSuper } = await getFreshAdminRole(email);
  return isSuper;
}

/**
 * Valida que el usuario actual tenga sesión activa, email verificado y privilegios frescos de administrador.
 */
export async function verifyAdminAuth(rateLimit?: ActionRateLimit): Promise<{
  userId: string;
  userEmail: string;
  userName: string;
  isSuper: boolean;
}> {
  const { userId } = await auth();
  if (!userId) {
    throw new PublicActionError('No autorizado: Debes iniciar sesión.');
  }

  if (rateLimit) {
    checkRateLimit(`${rateLimit.key}:${userId}`, rateLimit.max, rateLimit.windowMs ?? 60_000);
  }

  const user = await getCachedCurrentUser();
  const userEmail = getVerifiedPrimaryEmail(user);
  if (!userEmail) {
    throw new PublicActionError(
      'Acceso denegado: Tu cuenta no tiene un correo electrónico verificado.'
    );
  }

  const userName = resolveUserDisplayName(user, 'Administrador');

  const { isAdmin, isSuper } = await getFreshAdminRole(userEmail);
  if (!isAdmin) {
    throw new PublicActionError(
      'Acceso denegado: Tu cuenta no tiene permisos de administrador.'
    );
  }

  return { userId, userEmail, userName, isSuper };
}

/**
 * Valida que el usuario actual tenga rango fresco de Superadministrador.
 */
export async function verifySuperAdminAuth(rateLimit?: ActionRateLimit): Promise<{
  userId: string;
  userEmail: string;
  userName: string;
}> {
  const { userId, userEmail, userName, isSuper } = await verifyAdminAuth(rateLimit);
  if (!isSuper) {
    throw new PublicActionError(
      'Acceso denegado: Solo los Superadministradores pueden realizar esta acción.'
    );
  }

  return { userId, userEmail, userName };
}

/**
 * Obtiene la información del usuario autenticado actual y su rol fresco (sin exigir ser admin).
 */
export async function getCurrentUserAuth(rateLimit?: ActionRateLimit): Promise<{
  userId: string;
  userEmail: string;
  userName: string;
  isAdmin: boolean;
}> {
  const { userId } = await auth();
  if (!userId) {
    throw new PublicActionError('Debes iniciar sesión para realizar esta acción.');
  }

  if (rateLimit) {
    checkRateLimit(`${rateLimit.key}:${userId}`, rateLimit.max, rateLimit.windowMs ?? 60_000);
  }

  const user = await getCachedCurrentUser();
  const verifiedEmail = getVerifiedPrimaryEmail(user);
  const userEmail = verifiedEmail || '';
  const userName = resolveUserDisplayName(user, 'Estudiante');

  const { isAdmin } = userEmail ? await getFreshAdminRole(userEmail) : { isAdmin: false };

  return { userId, userEmail, userName, isAdmin };
}
