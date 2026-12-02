import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import {
  getStudentSummaries,
  readAllAbsencesForAdmin,
} from '@/lib/absencesStore';
import { calculateModuleStatsFromRecords } from '@/lib/absenceStats';
import { fetchPublicEvents } from '@/lib/calendarStore';
import { fetchAdminsList, fetchPendingAdminRequestsList } from '@/lib/adminStore';
import { getFreshAdminRole, getRequestVerifiedEmail } from '@/lib/adminAuth';
import AdminDashboard from '@/components/admin/AdminDashboard';
import AdminRequestCard from '@/components/admin/AdminRequestCard';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Panel de Administración · Horario DM2A',
  description: 'Control de asistencia, faltas y calendario protegidos por Clerk',
};

function AdminDashboardSkeleton() {
  return (
    <div
      className="w-full max-w-[1440px] flex flex-col gap-5 pb-12"
      aria-busy="true"
      aria-label="Cargando panel de administración"
    >
      <div className="border-b border-[var(--rule-strong)] pb-4 flex items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <span className="tech-skeleton h-7 w-64 block" />
          <span className="tech-skeleton h-4 w-48 block" />
        </div>
        <span className="tech-skeleton h-8 w-28 block rounded-[2px]" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="border border-[var(--rule-medium)] bg-[var(--bg-panel)] p-4 flex flex-col gap-2 rounded-[2px]"
          >
            <span className="tech-skeleton h-3.5 w-24 block" />
            <span className="tech-skeleton h-7 w-16 block" />
          </div>
        ))}
      </div>

      <div className="border border-[var(--rule-medium)] bg-[var(--bg-panel)] p-4 flex flex-col gap-3 rounded-[2px]">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="tech-skeleton h-10 w-full block" />
        ))}
      </div>
    </div>
  );
}

async function AdminDashboardLoader({
  userId,
  userEmail,
  isSuper,
}: {
  userId: string;
  userEmail: string | null;
  isSuper: boolean;
}) {
  const [
    initialRecords,
    initialSummaries,
    initialEvents,
    initialAdmins,
    initialPendingRequests,
  ] = await Promise.all([
    readAllAbsencesForAdmin(500),
    getStudentSummaries(),
    fetchPublicEvents(),
    isSuper ? fetchAdminsList() : Promise.resolve([]),
    isSuper ? fetchPendingAdminRequestsList() : Promise.resolve([]),
  ]);

  const myRecords = initialRecords.filter(
    (r) =>
      r.createdBy === userId ||
      (!r.createdBy &&
        Boolean(userEmail && r.createdByEmail?.trim().toLowerCase() === userEmail))
  );
  const initialStats = calculateModuleStatsFromRecords(myRecords);

  return (
    <AdminDashboard
      initialRecords={initialRecords}
      initialStats={initialStats}
      initialSummaries={initialSummaries}
      initialEvents={initialEvents}
      initialAdmins={initialAdmins}
      initialPendingRequests={initialPendingRequests}
      userEmail={userEmail ?? undefined}
      adminUserId={userId}
      isSuperAdmin={isSuper}
    />
  );
}

export default async function AdminPage() {
  const { userId } = await auth();

  if (!userId) {
    redirect('/sign-in');
  }

  const userEmail = await getRequestVerifiedEmail();

  // Consulta directa a DB sin caché compartida para evitar usar roles obsoletos en /admin
  const { isAdmin, isSuper } = await getFreshAdminRole(userEmail);

  if (!isAdmin) {
    return <AdminRequestCard userEmail={userEmail ?? undefined} />;
  }

  return (
    <Suspense fallback={<AdminDashboardSkeleton />}>
      <AdminDashboardLoader userId={userId} userEmail={userEmail} isSuper={isSuper} />
    </Suspense>
  );
}
