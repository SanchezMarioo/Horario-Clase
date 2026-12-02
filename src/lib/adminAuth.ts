import 'server-only';
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { auth, clerkClient, currentUser } from '@clerk/nextjs/server';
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

export interface TargetStudentInput {
  userId?: string;
  userName?: string;
  userEmail?: string;
}

export interface ResolvedTargetStudent {
  userId: string | null;
  userName: string | null;
  userEmail: string | null;
}

let cachedEnvAdminsRaw: string | undefined;
let cachedEnvAdminEmails: readonly string[] = [];

/**
 * Devuelve la lista normalizada de superadministradores definidos en `ADMIN_EMAILS`.
 */
export function getEnvSuperAdminEmails(): readonly string[] {
  const raw = process.env.ADMIN_EMAILS ?? '';
  if (raw !== cachedEnvAdminsRaw) {
    cachedEnvAdminsRaw = raw;
    cachedEnvAdminEmails =
      raw.trim().length > 0
        ? raw
            .split(',')
            .map((e) => e.trim().toLowerCase())
            .filter(Boolean)
        : [];
  }
  return cachedEnvAdminEmails;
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
  if (!normalizedEmail) return false;
  return getEnvSuperAdminEmails().includes(normalizedEmail.trim().toLowerCase());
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
 * Lectura del correo verificado exclusivamente para vistas personales no privilegiadas (`/`).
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

function isClerkNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const maybeErr = error as {
    status?: unknown;
    errors?: Array<{ code?: unknown }>;
  };
  if (maybeErr.status === 404) return true;
  return (
    Array.isArray(maybeErr.errors) &&
    maybeErr.errors.some((item) => item?.code === 'resource_not_found')
  );
}

/**
 * Resuelve y verifica en Clerk el alumno destino cuando un administrador registra faltas por otro usuario.
 */
export async function resolveAdminTargetStudent(
  caller: {
    userId: string;
    userName: string;
    userEmail: string;
    isAdmin: boolean;
  },
  validatedTarget?: TargetStudentInput
): Promise<ResolvedTargetStudent> {
  if (!validatedTarget || (!validatedTarget.userId && !validatedTarget.userEmail)) {
    return {
      userId: caller.userId,
      userName: caller.userName,
      userEmail: caller.userEmail || null,
    };
  }

  if (!caller.isAdmin) {
    throw new PublicActionError(
      'Acceso denegado: Solo los administradores pueden registrar faltas para otros alumnos.'
    );
  }

  const client = await clerkClient();
  const requestedEmail = validatedTarget.userEmail?.trim().toLowerCase() || '';
  const sanitizedTargetName = validatedTarget.userName
    ? sanitizeSingleLineText(validatedTarget.userName, 100)
    : '';

  if (validatedTarget.userId) {
    let target;
    try {
      target = await client.users.getUser(validatedTarget.userId);
    } catch (error) {
      if (isClerkNotFoundError(error)) {
        throw new PublicActionError('El usuario destino no existe.');
      }
      throw error;
    }

    const verifiedEmails = new Set(
      target.emailAddresses
        .filter((e) => e.verification?.status === 'verified' && Boolean(e.emailAddress))
        .map((e) => e.emailAddress.trim().toLowerCase())
    );

    if (requestedEmail && !verifiedEmails.has(requestedEmail)) {
      throw new PublicActionError(
        'El correo electrónico destino no coincide con un email verificado del alumno.'
      );
    }

    return {
      userId: target.id,
      userEmail: requestedEmail || getVerifiedPrimaryEmail(target) || null,
      userName: sanitizedTargetName || resolveUserDisplayName(target, 'Estudiante'),
    };
  }

  if (requestedEmail) {
    const { data: candidates } = await client.users.getUserList({
      emailAddress: [requestedEmail],
      limit: 2,
    });

    const matched = candidates.find((candidate) =>
      candidate.emailAddresses.some(
        (emailObj) =>
          emailObj.emailAddress.trim().toLowerCase() === requestedEmail &&
          emailObj.verification?.status === 'verified'
      )
    );

    if (matched) {
      return {
        userId: matched.id,
        userEmail: requestedEmail,
        userName: sanitizedTargetName || resolveUserDisplayName(matched, 'Estudiante'),
      };
    }

    return {
      userId: null,
      userEmail: requestedEmail,
      userName: sanitizedTargetName || null,
    };
  }

  return {
    userId: caller.userId,
    userName: caller.userName,
    userEmail: caller.userEmail || null,
  };
}
