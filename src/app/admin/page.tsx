import React from 'react';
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
      Boolean(userEmail && r.createdByEmail?.trim().toLowerCase() === userEmail)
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
