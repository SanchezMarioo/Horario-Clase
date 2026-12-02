'use server';

import { auth } from '@clerk/nextjs/server';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { revalidatePath, updateTag } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { CACHE_TAGS } from '@/lib/cacheTags';
import { PublicActionError, toSafeActionErrorMessage } from '@/lib/actionErrors';
import { checkRateLimit } from '@/lib/rateLimit';
import {
  AdminItem,
  AdminRequestItem,
  MyAdminRequestStatus,
  fetchAdminsList,
  fetchPendingAdminRequestsList,
} from '@/lib/adminStore';
import {
  getCachedCurrentUser,
  getFreshAdminRole,
  getVerifiedPrimaryEmail,
  isEnvSuperAdminEmail,
  resolveUserDisplayName,
  verifySuperAdminAuth,
} from '@/lib/adminAuth';
import { cuidOrIdSchema, optionalPlainTextSchema } from '@/lib/validation';

export type { AdminItem, AdminRequestItem, MyAdminRequestStatus };

const REJECTED_COOLDOWN_MS = 24 * 60 * 60 * 1000;

const addAdminSchema = z.object({
  email: z
    .string()
    .trim()
    .email('Introduce un correo electrónico válido')
    .max(150, 'Correo demasiado largo')
    .transform((e) => e.toLowerCase()),
  name: optionalPlainTextSchema(60, 'El nombre'),
  isSuper: z.boolean().optional(),
});

const requestReasonSchema = optionalPlainTextSchema(250, 'El motivo');

export type AdminActionResponse<T> = {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
};

/**
 * Consulta la lista de administradores del sistema (Solo Superadministradores).
 */
export async function getAdminsAction(): Promise<AdminActionResponse<AdminItem[]>> {
  try {
    await verifySuperAdminAuth({ key: 'admins:list', max: 40 });
    const list = await fetchAdminsList();
    return { success: true, data: list };
  } catch (error) {
    return {
      success: false,
      error: toSafeActionErrorMessage(error, 'Error al obtener administradores'),
    };
  }
}

/**
 * Da de alta a un nuevo administrador (Solo Superadministradores).
 */
export async function addAdminAction(
  formData: unknown
): Promise<AdminActionResponse<AdminItem>> {
  try {
    const { userName, userEmail } = await verifySuperAdminAuth({
      key: 'admins:add',
      max: 20,
    });
    const validated = addAdminSchema.parse(formData);
    const canGrantSuper = Boolean(validated.isSuper && isEnvSuperAdminEmail(userEmail));

    const created = await prisma.$transaction(async (tx) => {
      const existing = await tx.appAdmin.findFirst({
        where: { email: { equals: validated.email, mode: 'insensitive' } },
        select: { id: true },
      });

      if (existing) {
        throw new PublicActionError(
          `El usuario ${validated.email} ya figura como administrador.`
        );
      }

      return tx.appAdmin.create({
        data: {
          email: validated.email,
          name: validated.name ?? null,
          addedBy: `${userName} (${userEmail})`,
          isSuper: canGrantSuper,
        },
      });
    });

    updateTag(CACHE_TAGS.admins);
    revalidatePath('/admin');

    return {
      success: true,
      data: {
        id: created.id,
        email: created.email,
        name: created.name,
        addedBy: created.addedBy,
        createdAt: created.createdAt.toISOString(),
        isSuper: created.isSuper,
      },
      message: `${validated.email} ha sido añadido como administrador.`,
    };
  } catch (error) {
    return {
      success: false,
      error: toSafeActionErrorMessage(error, 'Error al añadir administrador'),
    };
  }
}

/**
 * Revoca el rol de administrador a un usuario (Solo Superadministradores).
 */
export async function removeAdminAction(
  id: string
): Promise<AdminActionResponse<boolean>> {
  try {
    const { userEmail } = await verifySuperAdminAuth({
      key: 'admins:remove',
      max: 20,
    });

    if (typeof id === 'string' && id.trim().startsWith('env-')) {
      return {
        success: false,
        error: 'No se puede eliminar un superadministrador configurado en el entorno.',
      };
    }

    const safeId = cuidOrIdSchema.parse(id);

    const revokedEmail = await prisma.$transaction(async (tx) => {
      const target = await tx.appAdmin.findUnique({
        where: { id: safeId },
        select: { email: true, isSuper: true },
      });
      if (!target) {
        throw new PublicActionError('Administrador no encontrado.');
      }

      if (target.email.trim().toLowerCase() === userEmail) {
        throw new PublicActionError(
          'Por seguridad, no puedes revocar tus propios permisos de administrador.'
        );
      }

      if (target.isSuper && !isEnvSuperAdminEmail(userEmail)) {
        throw new PublicActionError(
          'Solo un superadministrador de entorno puede revocar a otro superadministrador.'
        );
      }

      await tx.appAdmin.delete({ where: { id: safeId } });
      return target.email;
    });

    updateTag(CACHE_TAGS.admins);
    revalidatePath('/admin');

    return {
      success: true,
      data: true,
      message: `Se revocaron los permisos de ${revokedEmail}`,
    };
  } catch (error) {
    return {
      success: false,
      error: toSafeActionErrorMessage(error, 'Error al eliminar administrador'),
    };
  }
}

/**
 * Permite a un usuario autenticado con email verificado solicitar acceso de Administrador.
 */
export async function requestAdminAccessAction(
  reason?: string
): Promise<AdminActionResponse<MyAdminRequestStatus>> {
  try {
    const { userId } = await auth();
    if (!userId) {
      return { success: false, error: 'Debes iniciar sesión con tu cuenta.' };
    }

    checkRateLimit(`admins:request:${userId}`, 5, 60_000);

    // Validación Zod + sanitización antes de consultar Clerk o DB
    const validatedReason = requestReasonSchema.parse(reason) ?? null;

    const user = await getCachedCurrentUser();
    const userEmail = getVerifiedPrimaryEmail(user);
    if (!userEmail) {
      return {
        success: false,
        error: 'Tu cuenta debe tener un correo electrónico verificado.',
      };
    }

    const userName = resolveUserDisplayName(user, 'Estudiante');

    const { isAdmin } = await getFreshAdminRole(userEmail);
    if (isAdmin) {
      return { success: false, error: 'Ya tienes permisos de administrador activos.' };
    }

    let saved;
    try {
      saved = await prisma.$transaction(async (tx) => {
        const existingAdmin = await tx.appAdmin.findFirst({
          where: { email: { equals: userEmail, mode: 'insensitive' } },
          select: { id: true },
        });
        if (existingAdmin || isEnvSuperAdminEmail(userEmail)) {
          throw new PublicActionError('Ya tienes permisos de administrador activos.');
        }

        const matches = await tx.adminRequest.findMany({
          where: {
            OR: [
              { userId },
              { userEmail: { equals: userEmail, mode: 'insensitive' } },
            ],
          },
          orderBy: { updatedAt: 'desc' },
          take: 5,
          select: {
            id: true,
            userId: true,
            userEmail: true,
            status: true,
            updatedAt: true,
          },
        });

        const now = Date.now();
        for (const row of matches) {
          if (row.status === 'pending') {
            throw new PublicActionError('Ya tienes una solicitud pendiente de revisión.');
          }
          if (row.status === 'approved') {
            throw new PublicActionError('Tu solicitud ya fue aprobada anteriormente.');
          }
          if (row.status === 'rejected') {
            const elapsedMs = now - row.updatedAt.getTime();
            if (elapsedMs < REJECTED_COOLDOWN_MS) {
              const remainingHours = Math.max(
                1,
                Math.ceil((REJECTED_COOLDOWN_MS - elapsedMs) / (60 * 60 * 1000))
              );
              throw new PublicActionError(
                `Tu solicitud anterior fue rechazada. Podrás volver a intentarlo en ${remainingHours}h.`
              );
            }
          }
        }

        if (matches.length > 0) {
          const byUserId = matches.find((row) => row.userId === userId);
          const targetRow = byUserId ?? matches[0];
          const staleOtherIds = matches
            .filter((row) => row.id !== targetRow.id)
            .map((row) => row.id);

          if (staleOtherIds.length > 0) {
            await tx.adminRequest.deleteMany({
              where: { id: { in: staleOtherIds } },
            });
          }

          return tx.adminRequest.update({
            where: { id: targetRow.id },
            data: {
              userId,
              userEmail,
              userName,
              reason: validatedReason,
              status: 'pending',
              reviewedBy: null,
            },
            select: {
              status: true,
              reason: true,
              createdAt: true,
              updatedAt: true,
            },
          });
        }

        return tx.adminRequest.create({
          data: {
            userId,
            userEmail,
            userName,
            reason: validatedReason,
            status: 'pending',
          },
          select: {
            status: true,
            reason: true,
            createdAt: true,
            updatedAt: true,
          },
        });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new PublicActionError('Ya existe una solicitud activa para tu cuenta o correo.');
      }
      throw error;
    }

    updateTag(CACHE_TAGS.adminRequests);
    revalidatePath('/admin');

    return {
      success: true,
      data: {
        status: saved.status,
        reason: saved.reason,
        createdAt: saved.createdAt.toISOString(),
        updatedAt: saved.updatedAt.toISOString(),
      },
      message: 'Solicitud enviada. Un superadministrador revisará tu acceso.',
    };
  } catch (error) {
    return {
      success: false,
      error: toSafeActionErrorMessage(error, 'Error al enviar la solicitud'),
    };
  }
}

/**
 * Consulta el estado de la solicitud de administrador del usuario autenticado actual.
 */
export async function getMyAdminRequestStatusAction(): Promise<
  AdminActionResponse<MyAdminRequestStatus | null>
> {
  try {
    const { userId } = await auth();
    if (!userId) return { success: true, data: null };

    checkRateLimit(`admins:my-status:${userId}`, 30, 60_000);

    const req = await prisma.adminRequest.findUnique({
      where: { userId },
      select: {
        status: true,
        reason: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!req) return { success: true, data: null };

    return {
      success: true,
      data: {
        status: req.status,
        reason: req.reason,
        createdAt: req.createdAt.toISOString(),
        updatedAt: req.updatedAt.toISOString(),
      },
    };
  } catch (error) {
    return {
      success: false,
      error: toSafeActionErrorMessage(error, 'Error al consultar estado de solicitud'),
    };
  }
}

/**
 * Consulta las solicitudes de acceso pendientes (Solo Superadministradores).
 */
export async function getPendingAdminRequestsAction(): Promise<
  AdminActionResponse<AdminRequestItem[]>
> {
  try {
    await verifySuperAdminAuth({ key: 'admins:pending', max: 40 });
    const data = await fetchPendingAdminRequestsList();
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: toSafeActionErrorMessage(error, 'Error al obtener solicitudes'),
    };
  }
}

/**
 * Acepta una solicitud pendiente de forma atómica dando de alta al usuario como Administrador (Solo Superadministradores).
 */
export async function approveAdminRequestAction(
  requestId: string
): Promise<AdminActionResponse<boolean>> {
  try {
    const { userEmail: superAdminEmail, userName: superAdminName } =
      await verifySuperAdminAuth({ key: 'admins:approve', max: 30 });
    const safeRequestId = cuidOrIdSchema.parse(requestId);

    const targetEmail = await prisma.$transaction(async (tx) => {
      const claimed = await tx.adminRequest.updateMany({
        where: { id: safeRequestId, status: 'pending' },
        data: {
          status: 'approved',
          reviewedBy: superAdminEmail,
        },
      });

      if (claimed.count === 0) {
        throw new PublicActionError('Esta solicitud ya fue procesada.');
      }

      const request = await tx.adminRequest.findUnique({
        where: { id: safeRequestId },
        select: { userEmail: true, userName: true },
      });

      if (!request) {
        throw new PublicActionError('Esta solicitud ya fue procesada.');
      }

      const normalizedEmail = request.userEmail.trim().toLowerCase();
      const existingAdmin = await tx.appAdmin.findFirst({
        where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
        select: { id: true },
      });

      if (existingAdmin) {
        await tx.appAdmin.update({
          where: { id: existingAdmin.id },
          data: { name: request.userName },
        });
      } else {
        await tx.appAdmin.create({
          data: {
            email: normalizedEmail,
            name: request.userName,
            addedBy: `${superAdminName} (${superAdminEmail})`,
            isSuper: false,
          },
        });
      }

      return normalizedEmail;
    });

    updateTag(CACHE_TAGS.admins);
    updateTag(CACHE_TAGS.adminRequests);
    revalidatePath('/admin');

    return {
      success: true,
      data: true,
      message: `${targetEmail} ha sido aceptado como Administrador.`,
    };
  } catch (error) {
    return {
      success: false,
      error: toSafeActionErrorMessage(error, 'Error al aprobar solicitud'),
    };
  }
}

/**
 * Rechaza una solicitud de acceso pendiente de forma atómica (Solo Superadministradores).
 */
export async function rejectAdminRequestAction(
  requestId: string
): Promise<AdminActionResponse<boolean>> {
  try {
    const { userEmail: superAdminEmail } = await verifySuperAdminAuth({
      key: 'admins:reject',
      max: 30,
    });
    const safeRequestId = cuidOrIdSchema.parse(requestId);

    const targetEmail = await prisma.$transaction(async (tx) => {
      const claimed = await tx.adminRequest.updateMany({
        where: { id: safeRequestId, status: 'pending' },
        data: {
          status: 'rejected',
          reviewedBy: superAdminEmail,
        },
      });

      if (claimed.count === 0) {
        throw new PublicActionError('Esta solicitud ya fue procesada.');
      }

      const request = await tx.adminRequest.findUnique({
        where: { id: safeRequestId },
        select: { userEmail: true },
      });

      return request?.userEmail ?? '';
    });

    updateTag(CACHE_TAGS.adminRequests);
    revalidatePath('/admin');

    return {
      success: true,
      data: true,
      message: targetEmail ? `Solicitud de ${targetEmail} rechazada.` : 'Solicitud rechazada.',
    };
  } catch (error) {
    return {
      success: false,
      error: toSafeActionErrorMessage(error, 'Error al rechazar solicitud'),
    };
  }
}
