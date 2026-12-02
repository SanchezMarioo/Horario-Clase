'use server';

import { auth } from '@clerk/nextjs/server';
import { z } from 'zod';
import { updateTag } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { CACHE_TAGS } from '@/lib/cacheTags';
import {
  PublicActionError,
  runAction,
  runActionWithMessage,
} from '@/lib/actionErrors';
import { checkRateLimit } from '@/lib/rateLimit';
import {
  fetchAdminsList,
  fetchPendingAdminRequestsList,
  submitAdminAccessRequest,
} from '@/lib/adminStore';
import {
  getCachedCurrentUser,
  getVerifiedPrimaryEmail,
  isEnvSuperAdminEmail,
  resolveUserDisplayName,
  verifySuperAdminAuth,
} from '@/lib/adminAuth';
import {
  cuidOrIdSchema,
  normalizedEmailSchema,
  optionalPlainTextSchema,
} from '@/lib/validation';
import type { ActionResult } from '@/types/actions';
import type {
  AdminItem,
  AdminRequestItem,
  MyAdminRequestStatus,
} from '@/types/admin';

const addAdminSchema = z.object({
  email: normalizedEmailSchema,
  name: optionalPlainTextSchema(60, 'El nombre'),
  isSuper: z.boolean().optional(),
});

const requestReasonSchema = optionalPlainTextSchema(250, 'El motivo');

/**
 * Consulta la lista de administradores del sistema (Solo Superadministradores).
 */
export async function getAdminsAction(): Promise<ActionResult<AdminItem[]>> {
  return runAction(
    () => fetchAdminsList({ key: 'admins:list', max: 40 }),
    'Error al obtener administradores'
  );
}

/**
 * Da de alta a un nuevo administrador (Solo Superadministradores).
 */
export async function addAdminAction(formData: unknown): Promise<ActionResult<AdminItem>> {
  return runActionWithMessage(async () => {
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

    return {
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
  }, 'Error al añadir administrador');
}

/**
 * Revoca el rol de administrador a un usuario (Solo Superadministradores).
 */
export async function removeAdminAction(id: string): Promise<ActionResult<boolean>> {
  return runActionWithMessage(async () => {
    const { userEmail } = await verifySuperAdminAuth({
      key: 'admins:remove',
      max: 20,
    });

    if (typeof id === 'string' && id.trim().startsWith('env-')) {
      throw new PublicActionError(
        'No se puede eliminar un superadministrador configurado en el entorno.'
      );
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

    return {
      data: true,
      message: `Se revocaron los permisos de ${revokedEmail}`,
    };
  }, 'Error al eliminar administrador');
}

/**
 * Permite a un usuario autenticado con email verificado solicitar acceso de Administrador.
 */
export async function requestAdminAccessAction(
  reason?: string
): Promise<ActionResult<MyAdminRequestStatus>> {
  return runActionWithMessage(async () => {
    const { userId } = await auth();
    if (!userId) {
      throw new PublicActionError('Debes iniciar sesión con tu cuenta.');
    }

    checkRateLimit(`admins:request:${userId}`, 5, 60_000);

    // Validación Zod + sanitización antes de consultar Clerk o DB
    const validatedReason = requestReasonSchema.parse(reason) ?? null;

    const user = await getCachedCurrentUser();
    const userEmail = getVerifiedPrimaryEmail(user);
    if (!userEmail) {
      throw new PublicActionError('Tu cuenta debe tener un correo electrónico verificado.');
    }

    if (isEnvSuperAdminEmail(userEmail)) {
      throw new PublicActionError('Ya tienes permisos de administrador activos.');
    }

    const userName = resolveUserDisplayName(user, 'Estudiante');

    const data = await submitAdminAccessRequest({
      userId,
      userEmail,
      userName,
      reason: validatedReason,
    });

    updateTag(CACHE_TAGS.adminRequests);

    return {
      data,
      message: 'Solicitud enviada. Un superadministrador revisará tu acceso.',
    };
  }, 'Error al enviar la solicitud');
}

/**
 * Consulta el estado de la solicitud de administrador del usuario autenticado actual.
 */
export async function getMyAdminRequestStatusAction(): Promise<
  ActionResult<MyAdminRequestStatus | null>
> {
  return runAction(async () => {
    const { userId } = await auth();
    if (!userId) return null;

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

    if (!req) return null;

    return {
      status: req.status,
      reason: req.reason,
      createdAt: req.createdAt.toISOString(),
      updatedAt: req.updatedAt.toISOString(),
    };
  }, 'Error al consultar estado de solicitud');
}

/**
 * Consulta las solicitudes de acceso pendientes (Solo Superadministradores).
 */
export async function getPendingAdminRequestsAction(): Promise<
  ActionResult<AdminRequestItem[]>
> {
  return runAction(
    () => fetchPendingAdminRequestsList({ key: 'admins:pending', max: 40 }),
    'Error al obtener solicitudes'
  );
}

/**
 * Acepta una solicitud pendiente de forma atómica dando de alta al usuario como Administrador (Solo Superadministradores).
 */
export async function approveAdminRequestAction(
  requestId: string
): Promise<ActionResult<boolean>> {
  return runActionWithMessage(async () => {
    const { userEmail: superAdminEmail, userName: superAdminName } =
      await verifySuperAdminAuth({ key: 'admins:approve', max: 30 });
    const safeRequestId = cuidOrIdSchema.parse(requestId);

    const targetEmail = await prisma.$transaction(async (tx) => {
      const claimed = await tx.adminRequest.updateManyAndReturn({
        where: { id: safeRequestId, status: 'pending' },
        data: {
          status: 'approved',
          reviewedBy: superAdminEmail,
        },
        select: { userEmail: true, userName: true },
      });

      const request = claimed[0];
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

    return {
      data: true,
      message: `${targetEmail} ha sido aceptado como Administrador.`,
    };
  }, 'Error al aprobar solicitud');
}

/**
 * Rechaza una solicitud de acceso pendiente de forma atómica (Solo Superadministradores).
 */
export async function rejectAdminRequestAction(
  requestId: string
): Promise<ActionResult<boolean>> {
  return runActionWithMessage(async () => {
    const { userEmail: superAdminEmail } = await verifySuperAdminAuth({
      key: 'admins:reject',
      max: 30,
    });
    const safeRequestId = cuidOrIdSchema.parse(requestId);

    const claimed = await prisma.adminRequest.updateManyAndReturn({
      where: { id: safeRequestId, status: 'pending' },
      data: {
        status: 'rejected',
        reviewedBy: superAdminEmail,
      },
      select: { userEmail: true },
    });

    const request = claimed[0];
    if (!request) {
      throw new PublicActionError('Esta solicitud ya fue procesada.');
    }

    updateTag(CACHE_TAGS.adminRequests);

    return {
      data: true,
      message: request.userEmail
        ? `Solicitud de ${request.userEmail} rechazada.`
        : 'Solicitud rechazada.',
    };
  }, 'Error al rechazar solicitud');
}
