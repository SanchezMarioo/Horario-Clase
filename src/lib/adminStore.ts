import { unstable_cache } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { CACHE_TAGS } from '@/lib/cacheTags';

export type AdminItem = {
  id: string;
  email: string;
  name: string | null;
  addedBy: string | null;
  createdAt: string;
  isSuper?: boolean;
  isEnvSuperadmin?: boolean;
};

export type AdminRequestItem = {
  id: string;
  userId: string;
  userEmail: string;
  userName: string | null;
  reason: string | null;
  status: string;
  reviewedBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export const fetchAdminsList = unstable_cache(
  async (): Promise<AdminItem[]> => {
    const dbAdmins = await prisma.appAdmin.findMany({
      orderBy: { createdAt: 'desc' },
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

    const envAdmins = process.env.ADMIN_EMAILS;
    if (envAdmins && envAdmins.trim().length > 0) {
      const envList = envAdmins
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean);

      for (const envEmail of envList) {
        if (!list.some((a) => a.email === envEmail)) {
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
    }

    return list;
  },
  ['app-admins-list-v1'],
  {
    revalidate: 300,
    tags: [CACHE_TAGS.admins],
  }
);

export const fetchPendingAdminRequestsList = unstable_cache(
  async (): Promise<AdminRequestItem[]> => {
    const requests = await prisma.adminRequest.findMany({
      where: { status: 'pending' },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        userId: true,
        userEmail: true,
        userName: true,
        reason: true,
        status: true,
        reviewedBy: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return requests.map((r) => ({
      id: r.id,
      userId: r.userId,
      userEmail: r.userEmail,
      userName: r.userName,
      reason: r.reason,
      status: r.status,
      reviewedBy: r.reviewedBy,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));
  },
  ['admin-pending-requests-v1'],
  {
    revalidate: 300,
    tags: [CACHE_TAGS.adminRequests],
  }
);
