import 'server-only';
import { unstable_cache } from 'next/cache';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { CACHE_TAGS } from '@/lib/cacheTags';
import { PublicActionError } from '@/lib/actionErrors';
import {
  ActionRateLimit,
  getEnvSuperAdminEmails,
  isEnvSuperAdminEmail,
  verifySuperAdminAuth,
} from '@/lib/adminAuth';
import type {
  AdminItem,
  AdminRequestItem,
  MyAdminRequestStatus,
} from '@/types/admin';

export type { AdminItem, AdminRequestItem, MyAdminRequestStatus };

const REJECTED_COOLDOWN_MS = 24 * 60 * 60 * 1000;

const fetchAdminsListCached = unstable_cache(
  async (): Promise<AdminItem[]> => {
    const dbAdmins = await prisma.appAdmin.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        email: true,
        name: true,
        addedBy: true,
        isSuper: true,
        createdAt: true,
      },
    });

    const list: AdminItem[] = dbAdmins.map((a) => ({
      id: a.id,
      email: a.email,
      name: a.name,
      addedBy: a.addedBy,
      createdAt: a.createdAt.toISOString(),
      isSuper: a.isSuper,
      isEnvSuperadmin: false,
    }));

    const existingEmails = new Set(list.map((a) => a.email.trim().toLowerCase()));
    for (const envEmail of getEnvSuperAdminEmails()) {
      if (!existingEmails.has(envEmail)) {
        list.unshift({
          id: `env-${envEmail}`,
          email: envEmail,
          name: 'Superadministrador (.env)',
          addedBy: 'Variable de entorno',
          createdAt: new Date(0).toISOString(),
          isEnvSuperadmin: true,
        });
      }
    }

    return list;
  },
  ['app-admins-list-v1'],
  {
    revalidate: 300,
    tags: [CACHE_TAGS.admins],
  }
);

export async function fetchAdminsList(rateLimit?: ActionRateLimit): Promise<AdminItem[]> {
  await verifySuperAdminAuth(rateLimit);
  return fetchAdminsListCached();
}

const fetchPendingAdminRequestsListCached = unstable_cache(
  async (): Promise<AdminRequestItem[]> => {
    const requests = await prisma.adminRequest.findMany({
      where: { status: 'pending' },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        userEmail: true,
        userName: true,
        reason: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return requests.map((r) => ({
      id: r.id,
      userEmail: r.userEmail,
      userName: r.userName,
      reason: r.reason,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));
  },
  ['admin-pending-requests-v2'],
  {
    revalidate: 300,
    tags: [CACHE_TAGS.adminRequests],
  }
);

export async function fetchPendingAdminRequestsList(
  rateLimit?: ActionRateLimit
): Promise<AdminRequestItem[]> {
  await verifySuperAdminAuth(rateLimit);
  return fetchPendingAdminRequestsListCached();
}

/**
 * Registra o reactiva una solicitud de acceso de administrador de forma transaccional y segura.
 */
export async function submitAdminAccessRequest(input: {
  userId: string;
  userEmail: string;
  userName: string;
  reason: string | null;
}): Promise<MyAdminRequestStatus> {
  const { userId, userEmail, userName, reason } = input;

  try {
    const saved = await prisma.$transaction(async (tx) => {
      const existingAdmin = await tx.appAdmin.findFirst({
        where: { email: { equals: userEmail, mode: 'insensitive' } },
        select: { id: true },
      });
      if (existingAdmin || isEnvSuperAdminEmail(userEmail)) {
        throw new PublicActionError('Ya tienes permisos de administrador activos.');
      }

      const matches = await tx.adminRequest.findMany({
        where: {
          OR: [{ userId }, { userEmail: { equals: userEmail, mode: 'insensitive' } }],
        },
        orderBy: { updatedAt: 'desc' },
        take: 5,
        select: {
          id: true,
          userId: true,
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
            reason,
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
          reason,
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

    return {
      status: saved.status,
      reason: saved.reason,
      createdAt: saved.createdAt.toISOString(),
      updatedAt: saved.updatedAt.toISOString(),
    };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new PublicActionError('Ya existe una solicitud activa para tu cuenta o correo.');
    }
    throw error;
  }
}
