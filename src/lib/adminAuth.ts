import { auth, currentUser } from '@clerk/nextjs/server';
import type { User } from '@clerk/nextjs/server';
import { prisma } from '@/lib/prisma';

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
 * Comprueba si un correo verificado tiene permisos de administrador.
 * Solo lectura: nunca modifica registros ni autopromociona usuarios.
 */
export async function isUserAdmin(email?: string | null): Promise<boolean> {
  if (!email) return false;
  const normalizedEmail = email.trim().toLowerCase();

  if (isEnvSuperAdminEmail(normalizedEmail)) {
    return true;
  }

  try {
    const dbAdmin = await prisma.appAdmin.findUnique({
      where: { email: normalizedEmail },
    });
    return Boolean(dbAdmin);
  } catch (error) {
    console.error('Error verificando administrador en base de datos:', error);
    return false;
  }
}

/**
 * Comprueba si un correo verificado tiene rango de Superadministrador.
 * Solo lectura: nunca modifica registros ni autopromociona usuarios.
 */
export async function isUserSuperAdmin(email?: string | null): Promise<boolean> {
  if (!email) return false;
  const normalizedEmail = email.trim().toLowerCase();

  if (isEnvSuperAdminEmail(normalizedEmail)) {
    return true;
  }

  try {
    const admin = await prisma.appAdmin.findUnique({
      where: { email: normalizedEmail },
    });
    return Boolean(admin?.isSuper);
  } catch (error) {
    console.error('Error comprobando superadministrador:', error);
    return false;
  }
}

/**
 * Valida que el usuario actual tenga sesión activa, email verificado y privilegios de administrador.
 */
export async function verifyAdminAuth(): Promise<{
  userId: string;
  userEmail: string;
  userName: string;
}> {
  const { userId } = await auth();
  if (!userId) {
    throw new Error('No autorizado: Debes iniciar sesión.');
  }

  const user = await currentUser();
  const userEmail = getVerifiedPrimaryEmail(user);
  if (!userEmail) {
    throw new Error('Acceso denegado: Tu cuenta no tiene un correo electrónico verificado.');
  }

  const userName =
    user?.fullName ||
    (user?.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : null) ||
    userEmail.split('@')[0] ||
    'Administrador';

  const isAdmin = await isUserAdmin(userEmail);
  if (!isAdmin) {
    throw new Error(`Acceso denegado: El usuario ${userEmail} no tiene permisos de administrador.`);
  }

  return { userId, userEmail, userName };
}

/**
 * Valida que el usuario actual tenga rango de Superadministrador.
 */
export async function verifySuperAdminAuth(): Promise<{
  userId: string;
  userEmail: string;
  userName: string;
}> {
  const { userId, userEmail, userName } = await verifyAdminAuth();
  const isSuper = await isUserSuperAdmin(userEmail);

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

  const user = await currentUser();
  const userEmail = getVerifiedPrimaryEmail(user) || '';
  const userName =
    user?.fullName ||
    (user?.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : null) ||
    userEmail.split('@')[0] ||
    'Compañero';

  const isAdmin = userEmail ? await isUserAdmin(userEmail) : false;

  return { userId, userEmail, userName, isAdmin };
}
