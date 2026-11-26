import React from 'react';
import type { Metadata } from 'next';
import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { readAbsences } from '@/lib/absencesStore';
import {
  calculateModuleStatsFromRecords,
  computeStudentSummariesFromRecords,
} from '@/lib/absenceStats';
import { fetchPublicEvents } from '@/lib/calendarStore';
import { fetchAdminsList, fetchPendingAdminRequestsList } from '@/lib/adminStore';
import {
  getAdminRole,
  getCachedVerifiedUserEmail,
} from '@/lib/adminAuth';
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

  const userEmail = await getCachedVerifiedUserEmail(userId);

  // Consulta única de rol (isAdmin + isSuper en 1 query)
  const { isAdmin, isSuper } = await getAdminRole(userEmail);

  if (!isAdmin) {
    return <AdminRequestCard userEmail={userEmail ?? undefined} userId={userId} />;
  }

  // Carga paralela sin cascadas ni lecturas duplicadas de la tabla Absence
  const [initialRecords, initialEvents, initialAdmins, initialPendingRequests] =
    await Promise.all([
      readAbsences(),
      fetchPublicEvents(),
      fetchAdminsList(),
      isSuper ? fetchPendingAdminRequestsList() : Promise.resolve([]),
    ]);

  // Calcular resúmenes y stats personales en memoria a partir de initialRecords
  const initialSummaries = computeStudentSummariesFromRecords(initialRecords);
  const myRecords = initialRecords.filter(
    (r) =>
      r.createdBy === userId ||
      Boolean(userEmail && r.createdByEmail?.toLowerCase() === userEmail)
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
