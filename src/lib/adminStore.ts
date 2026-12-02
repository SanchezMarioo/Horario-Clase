import 'server-only';
import { unstable_cache } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { CACHE_TAGS } from '@/lib/cacheTags';
import { verifySuperAdminAuth } from '@/lib/adminAuth';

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
  userEmail: string;
  userName: string | null;
  reason: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
};

export type MyAdminRequestStatus = {
  status: string;
  reason: string | null;
  createdAt: string;
  updatedAt: string;
};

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

    const envAdmins = process.env.ADMIN_EMAILS;
    if (envAdmins && envAdmins.trim().length > 0) {
      const envList = envAdmins
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean);

      for (const envEmail of envList) {
        if (!list.some((a) => a.email.trim().toLowerCase() === envEmail)) {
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

export async function fetchAdminsList(): Promise<AdminItem[]> {
  await verifySuperAdminAuth();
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

export async function fetchPendingAdminRequestsList(): Promise<AdminRequestItem[]> {
  await verifySuperAdminAuth();
  return fetchPendingAdminRequestsListCached();
}
