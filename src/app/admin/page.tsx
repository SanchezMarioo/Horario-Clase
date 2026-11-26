import React from 'react';
import type { Metadata } from 'next';
import { auth, currentUser } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { readAbsences, calculateAbsenceStats, getStudentSummaries } from '@/lib/absencesStore';
import { getEventsAction } from '@/app/actions/calendar';
import { getAdminsAction } from '@/app/actions/admins';
import {
  getVerifiedPrimaryEmail,
  isUserAdmin,
  isUserSuperAdmin,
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

  // Si no está autenticado, redirigir a inicio de sesión
  if (!userId) {
    redirect('/sign-in');
  }

  const user = await currentUser();
  const userEmail = getVerifiedPrimaryEmail(user);

  // Verificación dinámica de Administrador (Base de datos + ENV) con email verificado
  const isAdmin = await isUserAdmin(userEmail);

  if (!isAdmin) {
    return <AdminRequestCard userEmail={userEmail ?? undefined} userId={userId} />;
  }

  const isSuper = await isUserSuperAdmin(userEmail);
  const initialRecords = await readAbsences();
  const initialSummaries = await getStudentSummaries();
  const initialStats = await calculateAbsenceStats(userId, false, userEmail);
  const eventsRes = await getEventsAction();
  const initialEvents = eventsRes.success && eventsRes.data ? eventsRes.data : [];
  const adminsRes = await getAdminsAction();
  const initialAdmins = adminsRes.success && adminsRes.data ? adminsRes.data : [];

  return (
    <AdminDashboard
      initialRecords={initialRecords}
      initialStats={initialStats}
      initialSummaries={initialSummaries}
      initialEvents={initialEvents}
      initialAdmins={initialAdmins}
      userEmail={userEmail ?? undefined}
      adminUserId={userId}
      isSuperAdmin={isSuper}
    />
  );
}
