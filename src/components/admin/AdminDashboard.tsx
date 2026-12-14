'use client';

import React, { useState, useTransition, useOptimistic, useCallback, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { AbsenceRecord, StudentAbsenceSummary } from '@/types/absence';
import { AcademicEvent } from '@/types/calendar';
import { SubjectId } from '@/types/schedule';
import type { AdminItem, AdminRequestItem } from '@/types/admin';
import type { ICloudSyncDashboardData } from '@/types/icloud';
import { SUBJECT_MAP } from '@/data/scheduleData';
import { matchesAbsenceOwner } from '@/lib/absenceMatching';
import { addAbsenceAction, deleteAbsenceAction } from '@/app/actions/absences';
import {
  addAdminAction,
  removeAdminAction,
  approveAdminRequestAction,
  rejectAdminRequestAction,
} from '@/app/actions/admins';
import AdminHeader from './AdminHeader';
import AdminTabs, { AdminSection } from './AdminTabs';
import AdminAbsencesSection from './faltas/AdminAbsencesSection';

const CalendarMonthView = dynamic(
  () => import('@/components/calendar/CalendarMonthView'),
  {
    loading: () => (
      <div className="w-full py-10 text-center font-mono-tabular text-xs text-[var(--ink-muted)]">
        Cargando calendario académico...
      </div>
    ),
  }
);

const AdminManagementSection = dynamic(
  () => import('./admins/AdminManagementSection')
);

const ICloudSyncSection = dynamic(
  () => import('./icloud/ICloudSyncSection')
);

interface AdminDashboardProps {
  initialRecords: AbsenceRecord[];
  initialSummaries?: StudentAbsenceSummary[];
  initialEvents?: AcademicEvent[];
  initialAdmins?: AdminItem[];
  initialPendingRequests?: AdminRequestItem[];
  initialICloudData?: ICloudSyncDashboardData | null;
  userEmail?: string;
  adminUserId?: string;
  isSuperAdmin?: boolean;
}

export default function AdminDashboard({
  initialRecords,
  initialSummaries = [],
  initialEvents = [],
  initialAdmins = [],
  initialPendingRequests = [],
  initialICloudData = null,
  userEmail,
  adminUserId,
  isSuperAdmin = false,
}: AdminDashboardProps) {
  const router = useRouter();
  const [activeSection, setActiveSection] = useState<AdminSection>('faltas');
  const [selectedStudentKey, setSelectedStudentKey] = useState<string>('all');
  const [selectedFilter, setSelectedFilter] = useState<'all' | SubjectId>('all');
  const [deletingIds, setDeletingIds] = useState<Set<string>>(() => new Set());

  const [isPending, startTransition] = useTransition();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [optimisticRecords, dispatchOptimisticRecord] = useOptimistic(
    initialRecords,
    (state: AbsenceRecord[], action: { type: 'delete'; id: string }) =>
      state.filter((r) => r.id !== action.id)
  );

  const [optimisticAdmins, dispatchOptimisticAdmin] = useOptimistic(
    initialAdmins,
    (state: AdminItem[], action: { type: 'delete'; id: string }) =>
      state.filter((a) => a.id !== action.id)
  );

  const [optimisticRequests, dispatchOptimisticRequest] = useOptimistic(
    initialPendingRequests,
    (state: AdminRequestItem[], action: { type: 'remove'; id: string }) =>
      state.filter((r) => r.id !== action.id)
  );

  const handleAddAbsence = useCallback(
    async (data: {
      subjectId: SubjectId;
      date: string;
      hours: number;
      justified: boolean;
      notes?: string;
      targetUser?: { userId?: string; userName?: string; userEmail?: string };
    }): Promise<boolean> => {
      setIsSubmitting(true);
      try {
        const res = await addAbsenceAction(data, data.targetUser);

        if (!res.success) {
          toast.error('Error al registrar la falta', {
            description: res.error || 'Verifica los datos e inténtalo de nuevo.',
          });
          return false;
        }

        const modName = SUBJECT_MAP[data.subjectId]?.name || 'Módulo';
        toast.success('Falta registrada', {
          description: `${data.hours}h en ${modName} para ${
            res.data.createdByName || res.data.createdByEmail || 'el alumno'
          }.`,
        });
        return true;
      } finally {
        setIsSubmitting(false);
      }
    },
    []
  );

  const handleDeleteAbsence = useCallback(
    (id: string, subjectName: string) => {
      if (deletingIds.has(id)) return;
      setDeletingIds((prev) => new Set(prev).add(id));

      startTransition(async () => {
        dispatchOptimisticRecord({ type: 'delete', id });
        try {
          const res = await deleteAbsenceAction(id);
          if (!res.success) {
            toast.error('Error al eliminar en el servidor', {
              id: 'absence-delete-toast',
              description: res.error,
            });
            return;
          }

          toast.success('Falta eliminada', {
            id: 'absence-delete-toast',
            description: `${subjectName} actualizada.`,
            duration: 1800,
          });
        } catch {
          toast.error('Error de conexión', { id: 'absence-delete-toast' });
        } finally {
          setDeletingIds((prev) => {
            const next = new Set(prev);
            next.delete(id);
            return next;
          });
        }
      });
    },
    [deletingIds, dispatchOptimisticRecord]
  );

  const handleAddAdmin = useCallback(
    async (email: string, name?: string): Promise<boolean> => {
      setIsSubmitting(true);
      try {
        const res = await addAdminAction({ email, name });

        if (!res.success) {
          toast.error('Error al añadir administrador', {
            description: res.error || 'Verifica los datos ingresados.',
          });
          return false;
        }

        toast.success(res.message || 'Administrador registrado');
        return true;
      } finally {
        setIsSubmitting(false);
      }
    },
    []
  );

  const handleRemoveAdmin = useCallback(
    (adm: AdminItem) => {
      toast(`¿Revocar permisos de administrador a ${adm.email}?`, {
        id: 'revoke-confirm-toast',
        description:
          'Ya no podrá gestionar el calendario ni dar de alta a otros administradores.',
        action: {
          label: 'Revocar',
          onClick: () => {
            startTransition(async () => {
              dispatchOptimisticAdmin({ type: 'delete', id: adm.id });
              try {
                const res = await removeAdminAction(adm.id);
                if (!res.success) {
                  toast.error('Error al revocar', {
                    id: 'revoke-confirm-toast',
                    description: res.error,
                  });
                  return;
                }
                toast.success(res.message || 'Permisos revocados', {
                  id: 'revoke-confirm-toast',
                });
              } catch {
                toast.error('Error de conexión al revocar', {
                  id: 'revoke-confirm-toast',
                });
              }
            });
          },
        },
        cancel: {
          label: 'Cancelar',
          onClick: () => {},
        },
      });
    },
    [dispatchOptimisticAdmin]
  );

  const handleApproveRequest = useCallback(
    (requestId: string, targetEmail: string): Promise<void> => {
      return new Promise((resolve) => {
        startTransition(async () => {
          dispatchOptimisticRequest({ type: 'remove', id: requestId });
          try {
            const res = await approveAdminRequestAction(requestId);
            if (!res.success) {
              toast.error('Error al aprobar', {
                id: 'admin-req-toast',
                description: res.error,
              });
              return;
            }
            toast.success(`${targetEmail} ahora es administrador`, {
              id: 'admin-req-toast',
              duration: 2500,
            });
          } catch {
            toast.error('Error al procesar la aprobación', { id: 'admin-req-toast' });
          } finally {
            resolve();
          }
        });
      });
    },
    [dispatchOptimisticRequest]
  );

  const handleRejectRequest = useCallback(
    (requestId: string, targetEmail: string): Promise<void> => {
      return new Promise((resolve) => {
        startTransition(async () => {
          dispatchOptimisticRequest({ type: 'remove', id: requestId });
          try {
            const res = await rejectAdminRequestAction(requestId);
            if (!res.success) {
              toast.error('Error al rechazar', {
                id: 'admin-req-toast',
                description: res.error,
              });
              return;
            }
            toast.info(`Solicitud de ${targetEmail} rechazada`, {
              id: 'admin-req-toast',
              duration: 2000,
            });
          } catch {
            toast.error('Error al procesar el rechazo', { id: 'admin-req-toast' });
          } finally {
            resolve();
          }
        });
      });
    },
    [dispatchOptimisticRequest]
  );

  const handleRefreshRequests = useCallback(() => {
    router.refresh();
  }, [router]);

  const myAdminAbsences = useMemo(() => {
    if (!adminUserId && !userEmail) return [];
    return optimisticRecords.filter((r) =>
      matchesAbsenceOwner(r, {
        selectedKey: adminUserId || userEmail || '',
        clerkUserId: adminUserId,
        email: userEmail,
      })
    );
  }, [optimisticRecords, adminUserId, userEmail]);

  const icloudPendingCount = useMemo(() => {
    if (!isSuperAdmin || !initialICloudData?.hasCredentials) return 0;
    return (
      initialICloudData.events.filter((ev) => ev.needsSync).length +
      initialICloudData.schoolEvents.filter((ev) => ev.needsSync).length
    );
  }, [isSuperAdmin, initialICloudData]);

  return (
    <div className="w-full max-w-[1440px] flex flex-col gap-5">
      <AdminHeader userEmail={userEmail} isSuperAdmin={isSuperAdmin} />

      <AdminTabs
        activeSection={activeSection}
        onSectionChange={setActiveSection}
        eventCount={initialEvents.length}
        adminCount={optimisticAdmins.length}
        pendingRequestCount={optimisticRequests.length}
        icloudPendingCount={icloudPendingCount}
        isSuperAdmin={isSuperAdmin}
      />

      {activeSection === 'faltas' && (
        <AdminAbsencesSection
          records={optimisticRecords}
          summaries={initialSummaries}
          selectedStudentKey={selectedStudentKey}
          selectedFilter={selectedFilter}
          deletingIds={deletingIds}
          isPending={isPending || isSubmitting}
          userEmail={userEmail}
          adminUserId={adminUserId}
          onSelectStudent={setSelectedStudentKey}
          onSelectFilter={setSelectedFilter}
          onAddAbsence={handleAddAbsence}
          onDeleteAbsence={handleDeleteAbsence}
        />
      )}

      {activeSection === 'calendario' && (
        <CalendarMonthView
          events={initialEvents}
          absences={myAdminAbsences}
          onRefresh={handleRefreshRequests}
          isAdmin={true}
          isSignedIn={Boolean(adminUserId)}
        />
      )}

      {isSuperAdmin && activeSection === 'admins' && (
        <AdminManagementSection
          admins={optimisticAdmins}
          pendingRequests={optimisticRequests}
          currentUserEmail={userEmail}
          isPending={isPending || isSubmitting}
          isSuperAdmin={isSuperAdmin}
          onAddAdmin={handleAddAdmin}
          onRemoveAdmin={handleRemoveAdmin}
          onApproveRequest={handleApproveRequest}
          onRejectRequest={handleRejectRequest}
          onRefreshRequests={handleRefreshRequests}
        />
      )}

      {isSuperAdmin && activeSection === 'icloud' && initialICloudData && (
        <ICloudSyncSection initialData={initialICloudData} />
      )}
    </div>
  );
}
