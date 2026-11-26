import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { auth, currentUser } from '@clerk/nextjs/server';
import type { User } from '@clerk/nextjs/server';
import { prisma } from '@/lib/prisma';
import { CACHE_TAGS } from '@/lib/cacheTags';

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
 * Memoizado por petición para evitar llamadas repetidas a la API de Clerk en mutaciones.
 */
export const getCachedCurrentUser = cache(async () => {
  return currentUser();
});

const VERIFIED_EMAIL_TTL_MS = 120_000;
const verifiedEmailCache = new Map<string, { email: string; expiresAt: number }>();

/**
 * Caché de corta duración en memoria por userId para rutas de lectura (/ y /admin),
 * evitando llamadas repetidas a la API de Clerk sin usar headers() dentro de unstable_cache.
 */
export async function getCachedVerifiedUserEmail(userId: string): Promise<string | null> {
  const now = Date.now();
  const cached = verifiedEmailCache.get(userId);
  if (cached && cached.expiresAt > now) {
    return cached.email;
  }

  const user = await getCachedCurrentUser();
  const email = getVerifiedPrimaryEmail(user);
  if (email) {
    if (verifiedEmailCache.size >= 500) {
      verifiedEmailCache.clear();
    }
    verifiedEmailCache.set(userId, { email, expiresAt: now + VERIFIED_EMAIL_TTL_MS });
  }
  return email;
}

/**
 * Mapa completo de administradores en caché compartida (O(1) en RAM, invalidado con updateTag).
 */
const getAdminRoleMap = unstable_cache(
  async (): Promise<Record<string, boolean>> => {
    const rows = await prisma.appAdmin.findMany({
      select: { email: true, isSuper: true },
    });
    const map: Record<string, boolean> = {};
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
 * Consulta O(1) memoizada por petición y cacheada entre peticiones.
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
      if (!(normalizedEmail in roleMap)) {
        return { isAdmin: false, isSuper: false };
      }
      return { isAdmin: true, isSuper: roleMap[normalizedEmail] };
    } catch (error) {
      console.error('Error verificando rol de administrador:', error);
      return { isAdmin: false, isSuper: false };
    }
  }
);

export async function isUserAdmin(email?: string | null): Promise<boolean> {
  const { isAdmin } = await getAdminRole(email);
  return isAdmin;
}

export async function isUserSuperAdmin(email?: string | null): Promise<boolean> {
  const { isSuper } = await getAdminRole(email);
  return isSuper;
}

/**
 * Valida que el usuario actual tenga sesión activa, email verificado y privilegios de administrador.
 */
export async function verifyAdminAuth(): Promise<{
  userId: string;
  userEmail: string;
  userName: string;
  isSuper: boolean;
}> {
  const { userId } = await auth();
  if (!userId) {
    throw new Error('No autorizado: Debes iniciar sesión.');
  }

  const user = await getCachedCurrentUser();
  const userEmail = getVerifiedPrimaryEmail(user);
  if (!userEmail) {
    throw new Error('Acceso denegado: Tu cuenta no tiene un correo electrónico verificado.');
  }

  const userName =
    user?.fullName ||
    (user?.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : null) ||
    userEmail.split('@')[0] ||
    'Administrador';

  const { isAdmin, isSuper } = await getAdminRole(userEmail);
  if (!isAdmin) {
    throw new Error(`Acceso denegado: El usuario ${userEmail} no tiene permisos de administrador.`);
  }

  return { userId, userEmail, userName, isSuper };
}

/**
 * Valida que el usuario actual tenga rango de Superadministrador.
 */
export async function verifySuperAdminAuth(): Promise<{
  userId: string;
  userEmail: string;
  userName: string;
}> {
  const { userId, userEmail, userName, isSuper } = await verifyAdminAuth();
  if (!isSuper) {
    throw new Error(
      'Acceso denegado: Solo los Superadministradores pueden realizar esta acción.'
    );
  }

  return { userId, userEmail, userName };
}

/**
 * Obtiene la información del usuario autenticado actual y su rol (sin exigir ser admin).
 */
export async function getCurrentUserAuth(): Promise<{
  userId: string;
  userEmail: string;
  userName: string;
  isAdmin: boolean;
}> {
  const { userId } = await auth();
  if (!userId) {
    throw new Error('Debes iniciar sesión para realizar esta acción.');
  }

  const user = await getCachedCurrentUser();
  const userEmail = getVerifiedPrimaryEmail(user) || '';
  const userName =
    user?.fullName ||
    (user?.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : null) ||
    userEmail.split('@')[0] ||
    'Compañero';

  const { isAdmin } = userEmail ? await getAdminRole(userEmail) : { isAdmin: false };

  return { userId, userEmail, userName, isAdmin };
}
