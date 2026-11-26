'use client';

import React, { useState, useEffect, useTransition } from 'react';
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
import CalendarMonthView from '@/components/calendar/CalendarMonthView';
import AddAdminForm from './admins/AddAdminForm';
import AdminListTable from './admins/AdminListTable';
import AdminPendingRequests from './admins/AdminPendingRequests';
import { Users, User, ArrowLeft, ShieldAlert, CheckCircle2, Clock } from 'lucide-react';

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

  useEffect(() => {
    setRecords(initialRecords);
  }, [initialRecords]);

  useEffect(() => {
    setStats(initialStats);
  }, [initialStats]);

  useEffect(() => {
    setSummaries(initialSummaries);
  }, [initialSummaries]);

  useEffect(() => {
    setEvents(initialEvents);
  }, [initialEvents]);

  useEffect(() => {
    setAdmins(initialAdmins);
  }, [initialAdmins]);

  useEffect(() => {
    setPendingRequests(initialPendingRequests);
  }, [initialPendingRequests]);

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

  // Lista de alumnos únicos
  const distinctStudents = React.useMemo(() => {
    const map = new Map<string, { userId: string; userName: string; userEmail: string }>();
    for (const s of summaries) {
      map.set(s.userId, { userId: s.userId, userName: s.userName, userEmail: s.userEmail });
    }
    for (const r of records) {
      const key = r.createdBy || r.createdByEmail || 'anonimo';
      if (!map.has(key)) {
        map.set(key, {
          userId: key,
          userName: r.createdByName || 'Estudiante',
          userEmail: r.createdByEmail || '',
        });
      }
    }
    return Array.from(map.values());
  }, [summaries, records]);

  // Handlers para Faltas
  const handleAddAbsence = async (data: {
    subjectId: SubjectId;
    date: string;
    hours: number;
    justified: boolean;
    notes?: string;
    targetUser?: { userId?: string; userName?: string; userEmail?: string };
  }): Promise<boolean> => {
    return new Promise((resolve) => {
      startTransition(async () => {
        const res = await addAbsenceAction(data, data.targetUser);

        if (!res.success || !res.data) {
          toast.error('Error al registrar la falta', {
            description: res.error || 'Verifica los datos e inténtalo de nuevo.',
          });
          resolve(false);
          return;
        }

        const updated = [res.data, ...records];
        setRecords(updated);
        await reloadSummaries();

        const modName =
          SUBJECT_MODULES.find((m) => m.id === data.subjectId)?.name || 'Módulo';
        toast.success('¡Falta registrada con éxito!', {
          description: `${data.hours}h en ${modName} para ${res.data.createdByName || 'el alumno'}.`,
        });
        resolve(true);
      });
    });
  };

  const handleDeleteAbsence = async (id: string, subjectName: string) => {
    if (deletingIds.has(id)) return;

    setDeletingIds((prev) => new Set(prev).add(id));

    // Optimistic update: eliminar instantáneamente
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

  // Handlers para Administradores
  const handleAddAdmin = async (email: string, name?: string): Promise<boolean> => {
    return new Promise((resolve) => {
      startTransition(async () => {
        const res = await addAdminAction({ email, name });

        if (!res.success || !res.data) {
          toast.error('Error al añadir administrador', {
            description: res.error || 'Verifica los datos ingresados.',
          });
          resolve(false);
          return;
        }

        setAdmins([res.data, ...admins]);
        toast.success(res.message || 'Administrador registrado con éxito');
        resolve(true);
      });
    });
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
            toast.success(res.message || 'Permisos revocados con éxito', { id: 'revoke-confirm-toast' });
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

      toast.success(`¡${targetEmail} ahora es Administrador!`, {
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

    toast.info(`Solicitud de ${targetEmail} rechazada`, {
      id: 'admin-req-toast',
      duration: 2000,
    });

    try {
      await rejectAdminRequestAction(requestId);
    } catch {
      reloadRequests();
    }
  };

  // Registros y estadísticas según el alumno seleccionado
  const isAllStudents = selectedStudentKey === 'all';

  const selectedStudentSummary = summaries.find(
    (s) => s.userId === selectedStudentKey || s.userEmail === selectedStudentKey
  );

  const selectedEmailLower = selectedStudentSummary?.userEmail?.trim().toLowerCase();

  const activeRecords = isAllStudents
    ? records
    : records.filter(
        (r) =>
          r.createdBy === selectedStudentKey ||
          r.createdByEmail === selectedStudentKey ||
          Boolean(selectedEmailLower && r.createdByEmail?.trim().toLowerCase() === selectedEmailLower)
      );

  // Estadísticas individuales calculadas sobre los registros activos del alumno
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
    <div className="w-full max-w-[1480px] flex flex-col gap-4">
      <AdminHeader userEmail={userEmail} isSuperAdmin={isSuperAdmin} />

      <AdminTabs
        activeSection={activeSection}
        onSectionChange={setActiveSection}
        eventCount={events.length}
        adminCount={admins.length}
        pendingRequestCount={pendingRequests.length}
      />

      {activeSection === 'faltas' && (
        <>
          {/* Selector de Ámbito / Alumno */}
          <div className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] px-4 py-3.5 rounded-[4px] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-[3px] bg-[var(--sig-active-bg)] border border-[rgba(52,211,153,0.35)] text-[var(--sig-active)]">
                {isAllStudents ? <Users size={18} /> : <User size={18} />}
              </div>
              <div>
                <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)] block">
                  Seguimiento de Asistencia · 12% Individual
                </span>
                <span className="font-display text-sm font-bold text-[var(--ink-primary)]">
                  {isAllStudents
                    ? 'Resumen General del Grupo DM2A'
                    : `Expediente de ${selectedStudentSummary?.userName || 'Alumno'}`}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={selectedStudentKey}
                onChange={(e) => setSelectedStudentKey(e.target.value)}
                className="bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[3px] px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)] cursor-pointer"
              >
                <option value="all">Todos los alumnos (Visión Global)</option>
                {adminUserId && (
                  <option value={adminUserId}>Mis Faltas Personales</option>
                )}
                {distinctStudents
                  .filter((s) => s.userId !== adminUserId)
                  .map((s) => {
                    const sum = summaries.find((sm) => sm.userId === s.userId);
                    const hoursText = sum ? `${sum.totalHours}h` : '0h';
                    return (
                      <option key={s.userId} value={s.userId}>
                        {s.userName} ({hoursText})
                      </option>
                    );
                  })}
              </select>

              {!isAllStudents && (
                <button
                  type="button"
                  onClick={() => setSelectedStudentKey('all')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[3px] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--rule-medium)] text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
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
            <div className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] p-4 sm:p-5 rounded-[4px]">
              <h3 className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-secondary)] mb-3 flex items-center gap-2">
                <Users size={15} className="text-[var(--sig-active)]" />
                Alumnos con Faltas Registradas ({summaries.length})
              </h3>
              {summaries.length === 0 ? (
                <div className="py-8 text-center text-[var(--ink-muted)] text-xs flex flex-col items-center gap-2">
                  <CheckCircle2 size={28} className="text-[var(--sig-active)]" />
                  <span>No hay faltas registradas en la clase.</span>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {summaries.map((s) => (
                    <div
                      key={s.userId}
                      onClick={() => setSelectedStudentKey(s.userId)}
                      className="p-3.5 rounded-[3px] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--rule-hairline)] hover:border-[var(--sig-active)] transition-colors cursor-pointer flex flex-col justify-between gap-2.5 group"
                    >
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <span className="text-xs font-bold text-[var(--ink-primary)] group-hover:text-[var(--sig-active)] transition-colors block">
                            {s.userName}
                          </span>
                          <span className="font-mono-tabular text-[11px] text-[var(--ink-muted)] truncate block max-w-[200px]">
                            {s.userEmail || 'Sin email'}
                          </span>
                        </div>
                        <span className="font-mono-tabular text-xs font-bold px-2 py-0.5 rounded-[2px] bg-[var(--sig-active-bg)] text-[var(--sig-active)] border border-[rgba(52,211,153,0.35)] whitespace-nowrap">
                          {s.totalHours}h
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[11px] pt-2 border-t border-[var(--rule-hairline)]">
                        <span className="font-mono-tabular text-[var(--ink-secondary)]">
                          {s.totalRecords} {s.totalRecords === 1 ? 'registro' : 'registros'}
                        </span>
                        {s.riskCount > 0 ? (
                          <span className="font-mono-tabular text-[var(--sig-danger)] font-semibold flex items-center gap-1">
                            <ShieldAlert size={12} /> {s.riskCount} en riesgo
                          </span>
                        ) : s.alertCount > 0 ? (
                          <span className="font-mono-tabular text-[var(--sig-warn)] font-semibold flex items-center gap-1">
                            <ShieldAlert size={12} /> {s.alertCount} en aviso
                          </span>
                        ) : (
                          <span className="font-mono-tabular text-[var(--sig-ok)] font-medium flex items-center gap-1">
                            <CheckCircle2 size={12} /> Correcto
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-1">
              <AddAbsenceForm
                onAddAbsence={handleAddAbsence}
                isPending={isPending}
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
                onStudentChange={setSelectedStudentKey}
                studentsList={distinctStudents.map((s) => ({
                  key: s.userId,
                  label: `${s.userName} (${s.userEmail})`,
                }))}
                onDeleteAbsence={handleDeleteAbsence}
                deletingIds={deletingIds}
                isPending={isPending}
                showStudentColumn={isAllStudents}
              />
            </div>
          </div>
        </>
      )}

      {/* Pestaña: Gestión del Calendario */}
      {activeSection === 'calendario' && (
        <CalendarMonthView
          events={events}
          isAdmin={true}
          onRefresh={reloadEvents}
        />
      )}

      {/* Pestaña: Administradores */}
      {activeSection === 'admins' && (
        <section className="flex flex-col gap-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {isSuperAdmin && (
              <AddAdminForm onAddAdmin={handleAddAdmin} isPending={isPending} />
            )}
            <div className={isSuperAdmin ? 'lg:col-span-2' : 'lg:col-span-3'}>
              <AdminListTable
                admins={admins}
                currentUserEmail={userEmail}
                onRemoveAdmin={handleRemoveAdmin}
                isPending={isPending}
                canManage={isSuperAdmin}
              />
            </div>
            {isSuperAdmin && (
              <AdminPendingRequests
                requests={pendingRequests}
                onApprove={handleApproveRequest}
                onReject={handleRejectRequest}
                onRefresh={reloadRequests}
              />
            )}
          </div>
        </section>
      )}
    </div>
  );
}
