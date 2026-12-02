'use client';

import React, { useState, useEffect, useTransition } from 'react';
import dynamic from 'next/dynamic';
import { AbsenceRecord, ModuleAbsenceStats, StudentAbsenceSummary } from '@/types/absence';
import { AcademicEvent } from '@/types/calendar';
import { SubjectId } from '@/types/schedule';
import { SUBJECT_MODULES } from '@/data/scheduleData';
import {
  addAbsenceAction,
  deleteAbsenceAction,
  getStudentSummariesAction,
} from '@/app/actions/absences';
import { getEventsAction } from '@/app/actions/calendar';
import {
  addAdminAction,
  removeAdminAction,
  AdminItem,
  AdminRequestItem,
  getPendingAdminRequestsAction,
  approveAdminRequestAction,
  rejectAdminRequestAction,
  getAdminsAction,
} from '@/app/actions/admins';
import { calculateModuleStatsFromRecords } from '@/lib/absenceStats';
import { toast } from 'sonner';

import AdminHeader from './AdminHeader';
import AdminTabs, { AdminSection } from './AdminTabs';
import AbsenceMetricsCards from './faltas/AbsenceMetricsCards';
import ModuleLimitsGrid from './faltas/ModuleLimitsGrid';
import AddAbsenceForm from './faltas/AddAbsenceForm';
import AbsenceHistoryTable from './faltas/AbsenceHistoryTable';
import { ArrowLeft } from 'lucide-react';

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

const AddAdminForm = dynamic(() => import('./admins/AddAdminForm'));
const AdminListTable = dynamic(() => import('./admins/AdminListTable'));
const AdminPendingRequests = dynamic(() => import('./admins/AdminPendingRequests'));

interface AdminDashboardProps {
  initialRecords: AbsenceRecord[];
  initialStats: ModuleAbsenceStats[];
  initialSummaries?: StudentAbsenceSummary[];
  initialEvents?: AcademicEvent[];
  initialAdmins?: AdminItem[];
  initialPendingRequests?: AdminRequestItem[];
  userEmail?: string;
  adminUserId?: string;
  isSuperAdmin?: boolean;
}

export default function AdminDashboard({
  initialRecords,
  initialStats,
  initialSummaries = [],
  initialEvents = [],
  initialAdmins = [],
  initialPendingRequests = [],
  userEmail,
  adminUserId,
  isSuperAdmin = false,
}: AdminDashboardProps) {
  const [activeSection, setActiveSection] = useState<AdminSection>('faltas');
  const [records, setRecords] = useState<AbsenceRecord[]>(initialRecords);
  const [stats, setStats] = useState<ModuleAbsenceStats[]>(initialStats);
  const [summaries, setSummaries] = useState<StudentAbsenceSummary[]>(initialSummaries);
  const [selectedStudentKey, setSelectedStudentKey] = useState<string>('all');
  const [events, setEvents] = useState<AcademicEvent[]>(initialEvents);
  const [admins, setAdmins] = useState<AdminItem[]>(initialAdmins);
  const [pendingRequests, setPendingRequests] =
    useState<AdminRequestItem[]>(initialPendingRequests);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());
  const [selectedFilter, setSelectedFilter] = useState<'all' | SubjectId>('all');

  const [isPending, startTransition] = useTransition();
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setRecords(initialRecords);
    setStats(initialStats);
    setSummaries(initialSummaries);
    setEvents(initialEvents);
    setAdmins(initialAdmins);
    setPendingRequests(initialPendingRequests);
  }, [
    initialRecords,
    initialStats,
    initialSummaries,
    initialEvents,
    initialAdmins,
    initialPendingRequests,
  ]);

  const reloadSummaries = async () => {
    const res = await getStudentSummariesAction();
    if (res.success && res.data) {
      setSummaries(res.data);
    }
  };

  const reloadEvents = async () => {
    const res = await getEventsAction();
    if (res.success && res.data) {
      setEvents(res.data);
    }
  };

  const reloadRequests = async () => {
    const res = await getPendingAdminRequestsAction();
    if (res.success && res.data) {
      setPendingRequests(res.data);
    }
  };

  const distinctStudents = React.useMemo(() => {
    const map = new Map<
      string,
      { key: string; userId?: string; userName: string; userEmail: string }
    >();
    for (const s of summaries) {
      map.set(s.userId, {
        key: s.userId,
        userId: s.clerkUserId,
        userName: s.userName,
        userEmail: s.userEmail,
      });
    }
    for (const r of records) {
      const normalizedEmail = r.createdByEmail?.trim().toLowerCase() || '';
      const key = r.createdBy || normalizedEmail || 'anonimo';
      const existing =
        map.get(key) ||
        (normalizedEmail
          ? Array.from(map.values()).find((item) => {
              if (item.userEmail.trim().toLowerCase() !== normalizedEmail) return false;
              return !r.createdBy || !item.userId;
            })
          : undefined);
      if (!existing) {
        if (r.createdBy || normalizedEmail) {
          map.set(key, {
            key,
            userId: r.createdBy,
            userName: r.createdByName || 'Estudiante',
            userEmail: r.createdByEmail || '',
          });
        }
      } else {
        if (r.createdBy && !existing.userId) {
          existing.userId = r.createdBy;
        }
        if (normalizedEmail && !existing.userEmail) {
          existing.userEmail = r.createdByEmail || normalizedEmail;
        }
      }
    }
    return Array.from(map.values()).filter((s) => Boolean(s.userId || s.userEmail));
  }, [summaries, records]);

  const handleAddAbsence = async (data: {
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

      if (!res.success || !res.data) {
        toast.error('Error al registrar la falta', {
          description: res.error || 'Verifica los datos e inténtalo de nuevo.',
        });
        return false;
      }

      setRecords((prev) => [res.data!, ...prev]);
      await reloadSummaries();

      const modName =
        SUBJECT_MODULES.find((m) => m.id === data.subjectId)?.name || 'Módulo';
      toast.success('Falta registrada', {
        description: `${data.hours}h en ${modName} para ${res.data.createdByName || res.data.createdByEmail || 'el alumno'}.`,
      });
      return true;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteAbsence = async (id: string, subjectName: string) => {
    if (deletingIds.has(id)) return;

    setDeletingIds((prev) => new Set(prev).add(id));

    const previousRecords = records;
    const updated = records.filter((r) => r.id !== id);
    setRecords(updated);

    toast.success('Falta eliminada', {
      id: 'absence-delete-toast',
      description: `${subjectName} actualizada.`,
      duration: 1800,
    });

    try {
      const res = await deleteAbsenceAction(id);
      if (!res.success) {
        setRecords(previousRecords);
        toast.error('Error al eliminar en el servidor', {
          id: 'absence-delete-toast',
          description: res.error,
        });
      } else {
        await reloadSummaries();
      }
    } catch {
      setRecords(previousRecords);
      toast.error('Error de conexión', { id: 'absence-delete-toast' });
    } finally {
      setDeletingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const handleAddAdmin = async (email: string, name?: string): Promise<boolean> => {
    setIsSubmitting(true);
    try {
      const res = await addAdminAction({ email, name });

      if (!res.success || !res.data) {
        toast.error('Error al añadir administrador', {
          description: res.error || 'Verifica los datos ingresados.',
        });
        return false;
      }

      setAdmins((prev) => [res.data!, ...prev]);
      toast.success(res.message || 'Administrador registrado');
      return true;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemoveAdmin = (adm: AdminItem) => {
    toast(`¿Revocar permisos de administrador a ${adm.email}?`, {
      id: 'revoke-confirm-toast',
      description: 'Ya no podrá gestionar el calendario ni dar de alta a otros administradores.',
      action: {
        label: 'Revocar',
        onClick: () => {
          startTransition(async () => {
            const res = await removeAdminAction(adm.id);
            if (!res.success) {
              toast.error('Error al revocar', { id: 'revoke-confirm-toast', description: res.error });
              return;
            }
            setAdmins(admins.filter((a) => a.id !== adm.id));
            toast.success(res.message || 'Permisos revocados', { id: 'revoke-confirm-toast' });
          });
        },
      },
      cancel: {
        label: 'Cancelar',
        onClick: () => {},
      },
    });
  };

  const handleApproveRequest = async (requestId: string, targetEmail: string) => {
    setPendingRequests((prev) => prev.filter((r) => r.id !== requestId));

    toast.success('Aprobando solicitud...', {
      id: 'admin-req-toast',
      duration: 1800,
    });

    try {
      const res = await approveAdminRequestAction(requestId);
      if (!res.success) {
        toast.error('Error al aprobar', {
          id: 'admin-req-toast',
          description: res.error,
        });
        reloadRequests();
        return;
      }

      toast.success(`${targetEmail} ahora es administrador`, {
        id: 'admin-req-toast',
        duration: 2500,
      });

      const adminsRes = await getAdminsAction();
      if (adminsRes.success && adminsRes.data) {
        setAdmins(adminsRes.data);
      }
    } catch {
      toast.error('Error al procesar la aprobación', { id: 'admin-req-toast' });
      reloadRequests();
    }
  };

  const handleRejectRequest = async (requestId: string, targetEmail: string) => {
    setPendingRequests((prev) => prev.filter((r) => r.id !== requestId));

    try {
      const res = await rejectAdminRequestAction(requestId);
      if (!res.success) {
        toast.error('Error al rechazar', {
          id: 'admin-req-toast',
          description: res.error,
        });
        reloadRequests();
        return;
      }

      toast.info(`Solicitud de ${targetEmail} rechazada`, {
        id: 'admin-req-toast',
        duration: 2000,
      });
    } catch {
      toast.error('Error al procesar el rechazo', { id: 'admin-req-toast' });
      reloadRequests();
    }
  };

  const isAllStudents = selectedStudentKey === 'all';
  const normalizedSelectedKey = selectedStudentKey.trim().toLowerCase();
  const normalizedAdminEmail = userEmail?.trim().toLowerCase();

  const selectedStudentSummary = summaries.find(
    (s) =>
      s.userId === selectedStudentKey ||
      s.clerkUserId === selectedStudentKey ||
      (!s.clerkUserId && s.userEmail.trim().toLowerCase() === normalizedSelectedKey) ||
      Boolean(
        adminUserId &&
          selectedStudentKey === adminUserId &&
          !s.clerkUserId &&
          normalizedAdminEmail &&
          s.userEmail.trim().toLowerCase() === normalizedAdminEmail
      )
  );

  const selectedEmailLower =
    selectedStudentSummary?.userEmail?.trim().toLowerCase() ||
    (adminUserId && selectedStudentKey === adminUserId ? normalizedAdminEmail : undefined);

  const activeRecords = isAllStudents
    ? records
    : records.filter(
        (r) =>
          r.createdBy === selectedStudentKey ||
          (selectedStudentSummary?.clerkUserId
            ? r.createdBy === selectedStudentSummary.clerkUserId
            : false) ||
          (!r.createdBy &&
            (r.createdByEmail?.trim().toLowerCase() === normalizedSelectedKey ||
              Boolean(
                selectedEmailLower &&
                  r.createdByEmail?.trim().toLowerCase() === selectedEmailLower
              )))
      );

  const activeStats = isAllStudents
    ? stats
    : calculateModuleStatsFromRecords(activeRecords);

  const activeTotalHours = isAllStudents
    ? Number(summaries.reduce((acc, s) => acc + s.totalHours, 0).toFixed(2))
    : Number(activeRecords.reduce((acc, r) => acc + r.hours, 0).toFixed(2));

  const activeJustifiedHours = isAllStudents
    ? Number(summaries.reduce((acc, s) => acc + s.justifiedHours, 0).toFixed(2))
    : Number(
        activeRecords
          .filter((r) => r.justified)
          .reduce((acc, r) => acc + r.hours, 0)
          .toFixed(2)
      );

  const activeRiskCount = isAllStudents
    ? summaries.filter((s) => s.riskCount > 0).length
    : activeStats.filter((s) => s.status === 'danger').length;

  const activeAlertCount = isAllStudents
    ? summaries.filter((s) => s.alertCount > 0).length
    : activeStats.filter((s) => s.status === 'warning').length;

  return (
    <div className="w-full max-w-[1440px] flex flex-col gap-5">
      <AdminHeader userEmail={userEmail} isSuperAdmin={isSuperAdmin} />

      <AdminTabs
        activeSection={activeSection}
        onSectionChange={setActiveSection}
        eventCount={events.length}
        adminCount={admins.length}
        pendingRequestCount={pendingRequests.length}
        isSuperAdmin={isSuperAdmin}
      />

      {activeSection === 'faltas' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[var(--ink-primary)] m-0">
                {isAllStudents
                  ? 'Resumen general de DM2A'
                  : `Expediente de ${selectedStudentSummary?.userName || 'Alumno'}`}
              </h2>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5 m-0">
                Seguimiento individual de faltas sobre el límite del 12%.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label="Seleccionar alumno"
                value={selectedStudentKey}
                onChange={(e) => setSelectedStudentKey(e.target.value)}
                className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[2px] px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)] cursor-pointer"
              >
                <option value="all">Todos los alumnos</option>
                {adminUserId && (
                  <option value={adminUserId}>Mis faltas personales</option>
                )}
                {distinctStudents
                  .filter(
                    (s) =>
                      s.userId !== adminUserId &&
                      !(
                        !s.userId &&
                        userEmail &&
                        s.userEmail.trim().toLowerCase() === userEmail.trim().toLowerCase()
                      )
                  )
                  .map((s) => {
                    const sum = summaries.find((sm) => sm.userId === s.key);
                    const hoursText = sum ? `${sum.totalHours}h` : '0h';
                    return (
                      <option key={s.key} value={s.key}>
                        {s.userName} ({hoursText})
                      </option>
                    );
                  })}
              </select>

              {!isAllStudents && (
                <button
                  type="button"
                  onClick={() => setSelectedStudentKey('all')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[2px] bg-[var(--bg-panel)] hover:bg-[var(--bg-elevated)] border border-[var(--rule-medium)] text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
                >
                  <ArrowLeft size={14} /> Volver a todos
                </button>
              )}
            </div>
          </div>

          <AbsenceMetricsCards
            totalHours={activeTotalHours}
            justifiedHours={activeJustifiedHours}
            riskCount={activeRiskCount}
            alertCount={activeAlertCount}
          />

          {!isAllStudents ? (
            <ModuleLimitsGrid stats={activeStats} />
          ) : (
            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-bold text-[var(--ink-primary)] m-0">
                Alumnos con faltas registradas ({summaries.length})
              </h3>

              {summaries.length === 0 ? (
                <p className="py-3 border-y border-[var(--rule-hairline)] text-xs text-[var(--ink-muted)] m-0">
                  No hay faltas registradas en la clase.
                </p>
              ) : (
                <div className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[2px] overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-[var(--bg-inset)] border-b border-[var(--rule-medium)] font-mono-tabular text-xs text-[var(--ink-muted)]">
                        <th className="py-2.5 px-4 font-semibold">Alumno</th>
                        <th className="py-2.5 px-4 font-semibold">Registros</th>
                        <th className="py-2.5 px-4 font-semibold">Total</th>
                        <th className="py-2.5 px-4 text-right font-semibold">Estado 12%</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--rule-hairline)]">
                      {summaries.map((s) => (
                        <tr
                          key={s.userId}
                          onClick={() => setSelectedStudentKey(s.userId)}
                          className="hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
                        >
                          <td className="py-2.5 px-4">
                            <span className="font-semibold text-[var(--ink-primary)] block">
                              {s.userName}
                            </span>
                            <span className="font-mono-tabular text-[11px] text-[var(--ink-muted)]">
                              {s.userEmail || 'Sin email'}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 font-mono-tabular text-[var(--ink-secondary)]">
                            {s.totalRecords}
                          </td>
                          <td className="py-2.5 px-4 font-mono-tabular font-bold text-[var(--ink-primary)]">
                            {s.totalHours}h
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono-tabular font-bold">
                            {s.riskCount > 0 ? (
                              <span className="text-[var(--sig-danger)]">{s.riskCount} en riesgo</span>
                            ) : s.alertCount > 0 ? (
                              <span className="text-[var(--sig-warn)]">{s.alertCount} en aviso</span>
                            ) : (
                              <span className="text-[var(--sig-ok)]">Margen cómodo</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-1">
              <AddAbsenceForm
                onAddAbsence={handleAddAbsence}
                isPending={isPending || isSubmitting}
                studentsList={distinctStudents}
                currentStudentKey={selectedStudentKey}
              />
            </div>
            <div className="lg:col-span-2">
              <AbsenceHistoryTable
                records={records}
                selectedFilter={selectedFilter}
                onFilterChange={setSelectedFilter}
                selectedStudent={selectedStudentKey}
                selectedStudentEmail={selectedEmailLower}
                onStudentChange={setSelectedStudentKey}
                studentsList={distinctStudents.map((s) => ({
                  key: s.key,
                  label: s.userEmail ? `${s.userName} (${s.userEmail})` : s.userName,
                }))}
                onDeleteAbsence={handleDeleteAbsence}
                deletingIds={deletingIds}
                isPending={isPending || isSubmitting}
                showStudentColumn={isAllStudents}
              />
            </div>
          </div>
        </>
      )}

      {activeSection === 'calendario' && (
        <CalendarMonthView
          events={events}
          isAdmin={true}
          onRefresh={reloadEvents}
        />
      )}

      {isSuperAdmin && activeSection === 'admins' && (
        <section className="flex flex-col gap-5">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <AddAdminForm
              onAddAdmin={handleAddAdmin}
              isPending={isPending || isSubmitting}
            />
            <div className="lg:col-span-2">
              <AdminListTable
                admins={admins}
                currentUserEmail={userEmail}
                onRemoveAdmin={handleRemoveAdmin}
                isPending={isPending || isSubmitting}
                canManage={isSuperAdmin}
              />
            </div>
            <AdminPendingRequests
              requests={pendingRequests}
              onApprove={handleApproveRequest}
              onReject={handleRejectRequest}
              onRefresh={reloadRequests}
            />
          </div>
        </section>
      )}
    </div>
  );
}
