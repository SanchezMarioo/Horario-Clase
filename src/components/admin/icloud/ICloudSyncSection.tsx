'use client';

import React, { useEffect, useState } from 'react';
import { RefreshCw, CheckCircle2, AlertTriangle, Smartphone, Save, PlugZap } from 'lucide-react';
import { toast } from 'sonner';
import { SUBJECT_MAP } from '@/data/scheduleData';
import type { SubjectId } from '@/types/schedule';
import { EVENT_TYPE_META, formatDateTimeShort, formatDisplayDate } from '@/lib/calendarUtils';
import {
  getICloudDashboardAction,
  syncAllExamsToICloudAction,
  syncSingleEventToICloudAction,
  testICloudConnectionAction,
  updateICloudConfigAction,
} from '@/app/actions/icloud';
import type {
  ICloudCalendarOption,
  ICloudSyncDashboardData,
} from '@/types/icloud';

interface ICloudSyncSectionProps {
  initialData: ICloudSyncDashboardData;
}

const REMINDER_OPTIONS = [
  { value: 0, label: 'Sin aviso extra' },
  { value: 30, label: '30 minutos antes' },
  { value: 60, label: '1 hora antes (o 09:00 mismo día)' },
  { value: 120, label: '2 horas antes' },
  { value: 1440, label: '1 día antes (09:00 si es día completo)' },
  { value: 2880, label: '2 días antes (09:00 si es día completo)' },
] as const;

const SCHOOL_TYPE_LABELS: Record<string, string> = {
  holiday: 'Fiesta laboral',
  'non-teaching': 'Día no lectivo',
  vacation: 'Vacaciones escolares',
  milestone: 'Curso DM2A',
};

export default function ICloudSyncSection({ initialData }: ICloudSyncSectionProps) {
  const [data, setData] = useState<ICloudSyncDashboardData>(initialData);
  const [enabled, setEnabled] = useState(initialData.enabled);
  const [onlyExams, setOnlyExams] = useState(initialData.onlyExams);
  const [includeSchoolCalendar, setIncludeSchoolCalendar] = useState(
    initialData.includeSchoolCalendar
  );
  const [tableFilter, setTableFilter] = useState<'all' | 'academic' | 'school'>('all');
  const [calendarUrl, setCalendarUrl] = useState(initialData.calendarUrl ?? '');
  const [calendarName, setCalendarName] = useState(initialData.calendarName ?? '');
  const [reminderMinutes, setReminderMinutes] = useState(initialData.reminderMinutes);
  const [calendars, setCalendars] = useState<ICloudCalendarOption[]>([]);

  const [isTesting, setIsTesting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isBatchSyncing, setIsBatchSyncing] = useState(false);
  const [syncingEventIds, setSyncingEventIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    setData(initialData);
    setEnabled(initialData.enabled);
    setOnlyExams(initialData.onlyExams);
    setIncludeSchoolCalendar(initialData.includeSchoolCalendar);
    setCalendarUrl(initialData.calendarUrl ?? '');
    setCalendarName(initialData.calendarName ?? '');
    setReminderMinutes(initialData.reminderMinutes);
  }, [initialData]);

  const reloadDashboard = async () => {
    const res = await getICloudDashboardAction();
    if (res.success) {
      setData(res.data);
    }
  };

  const handleTestConnection = async () => {
    if (isTesting) return;
    setIsTesting(true);
    try {
      const res = await testICloudConnectionAction();
      if (!res.success) {
        toast.error('Fallo al conectar con iCloud', { description: res.error });
        await reloadDashboard();
        return;
      }

      setCalendars(res.data.calendars);
      if (res.data.selectedCalendarUrl) {
        setCalendarUrl(res.data.selectedCalendarUrl);
      }
      if (res.data.selectedCalendarName) {
        setCalendarName(res.data.selectedCalendarName);
      }
      toast.success('Conexión verificada', { description: res.message });
      await reloadDashboard();
    } catch {
      toast.error('Error de red al probar conexión con iCloud');
    } finally {
      setIsTesting(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    try {
      const selectedCal = calendars.find((c) => c.url === calendarUrl);
      const res = await updateICloudConfigAction({
        enabled,
        onlyExams,
        includeSchoolCalendar,
        calendarUrl: calendarUrl || null,
        calendarName: selectedCal?.displayName || calendarName || undefined,
        reminderMinutes,
      });

      if (!res.success) {
        toast.error('Error al guardar preferencias', { description: res.error });
        return;
      }

      setData(res.data);
      toast.success('Preferencias guardadas', { description: res.message });
    } catch {
      toast.error('Error de conexión al guardar preferencias');
    } finally {
      setIsSaving(false);
    }
  };

  const handleBatchSync = async (forceAll: boolean) => {
    if (isBatchSyncing) return;
    setIsBatchSyncing(true);
    try {
      const res = await syncAllExamsToICloudAction({ forceAll });
      if (!res.success) {
        toast.error('Error en sincronización masiva', { description: res.error });
        await reloadDashboard();
        return;
      }

      if (res.data.failedCount > 0) {
        toast.warning('Sincronización completada con avisos', {
          description: res.message || res.data.lastError || undefined,
        });
      } else {
        toast.success('Sincronización con iCloud completada', {
          description: res.message,
        });
      }
      await reloadDashboard();
    } catch {
      toast.error('Error de conexión durante la sincronización');
    } finally {
      setIsBatchSyncing(false);
    }
  };

  const handleSyncOne = async (eventId: string) => {
    if (syncingEventIds.has(eventId)) return;
    setSyncingEventIds((prev) => new Set(prev).add(eventId));
    try {
      const res = await syncSingleEventToICloudAction(eventId);
      if (!res.success) {
        toast.error('No se pudo sincronizar el evento', { description: res.error });
      } else {
        toast.success('Evento sincronizado', { description: res.message });
      }
      await reloadDashboard();
    } catch {
      toast.error('Error de conexión al sincronizar el evento');
    } finally {
      setSyncingEventIds((prev) => {
        const next = new Set(prev);
        next.delete(eventId);
        return next;
      });
    }
  };

  const allTrackedEvents = [...data.events, ...data.schoolEvents].sort((a, b) =>
    a.date.localeCompare(b.date)
  );
  const visibleEvents =
    tableFilter === 'academic'
      ? data.events
      : tableFilter === 'school'
      ? data.schoolEvents
      : allTrackedEvents;

  const pendingCount = allTrackedEvents.filter((ev) => ev.needsSync).length;
  const errorCount = allTrackedEvents.filter((ev) => Boolean(ev.icloudSyncError)).length;

  return (
    <section className="flex flex-col gap-5">
      {/* Cabecera de estado */}
      <div className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] p-4 sm:p-5 rounded-[2px] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <Smartphone size={16} className="text-[var(--sig-active)]" />
            <h2 className="text-sm font-bold text-[var(--ink-primary)] m-0">
              Sincronización directa con iCloud (CalDAV)
            </h2>
            <span
              className={`font-mono-tabular text-[11px] font-bold px-2 py-0.5 rounded-[2px] border ${
                data.hasCredentials
                  ? data.enabled
                    ? 'bg-[var(--sig-ok-bg)] text-[var(--sig-ok)] border-[rgba(46,107,70,0.35)]'
                    : 'bg-[var(--bg-inset)] text-[var(--ink-muted)] border-[var(--rule-medium)]'
                  : 'bg-[var(--sig-warn-bg)] text-[var(--sig-warn)] border-[rgba(138,86,18,0.35)]'
              }`}
            >
              {!data.hasCredentials
                ? 'Faltan variables .env'
                : data.enabled
                ? 'Activa'
                : 'Pausada'}
            </span>
          </div>

          <p className="text-xs text-[var(--ink-muted)] m-0">
            {data.hasCredentials ? (
              <>
                Cuenta conectada:{' '}
                <span className="font-mono-tabular text-[var(--ink-primary)] font-semibold">
                  {data.maskedEmail}
                </span>
                {' · '}Zona horaria:{' '}
                <span className="font-mono-tabular text-[var(--ink-secondary)]">
                  {data.timezone}
                </span>
                {data.lastSyncAt && (
                  <>
                    {' · '}Último envío:{' '}
                    <span className="font-mono-tabular text-[var(--ink-secondary)]">
                      {formatDateTimeShort(data.lastSyncAt)}
                    </span>
                  </>
                )}
              </>
            ) : (
              'Exclusivo para tu cuenta de Superadministrador. Configura ICLOUD_EMAIL e ICLOUD_APP_PASSWORD en el servidor.'
            )}
          </p>

          {data.lastSyncError && (
            <p className="text-xs text-[var(--sig-danger)] mt-1 m-0 flex items-center gap-1.5">
              <AlertTriangle size={13} className="shrink-0" />
              <span>Último error: {data.lastSyncError}</span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={!data.hasCredentials || isTesting || isBatchSyncing}
            className="px-3 py-1.5 rounded-[2px] text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] bg-[var(--bg-inset)] hover:bg-[var(--bg-elevated)] border border-[var(--rule-medium)] transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <PlugZap size={13} className={isTesting ? 'animate-pulse' : ''} />
            {isTesting ? 'Conectando...' : 'Probar conexión'}
          </button>

          <button
            type="button"
            onClick={() => handleBatchSync(false)}
            disabled={!data.hasCredentials || !data.enabled || isBatchSyncing || isTesting}
            className="px-3.5 py-1.5 rounded-[2px] text-xs font-bold bg-[var(--sig-active)] hover:bg-[var(--sig-active-hover)] text-[var(--sig-active-ink)] transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={13} className={isBatchSyncing ? 'animate-spin' : ''} />
            {isBatchSyncing
              ? 'Sincronizando...'
              : pendingCount > 0
              ? `Sincronizar pendientes (${pendingCount})`
              : 'Sincronizar ahora'}
          </button>
        </div>
      </div>

      {!data.hasCredentials && (
        <div className="bg-[var(--bg-inset)] border border-[var(--rule-medium)] p-4 rounded-[2px] text-xs text-[var(--ink-secondary)] space-y-2">
          <p className="font-bold text-[var(--ink-primary)] m-0">
            Cómo activar tu conexión con iCloud (3 pasos):
          </p>
          <ol className="list-decimal pl-5 space-y-1 m-0">
            <li>
              Entra en{' '}
              <span className="font-mono-tabular text-[var(--ink-primary)]">account.apple.com</span>{' '}
              → <strong>Inicio de sesión y seguridad</strong> → <strong>Contraseñas de aplicaciones</strong> y crea una contraseña nueva.
            </li>
            <li>
              Añade <code className="font-mono-tabular text-[var(--ink-primary)]">ICLOUD_EMAIL</code> y{' '}
              <code className="font-mono-tabular text-[var(--ink-primary)]">ICLOUD_APP_PASSWORD</code> a tu{' '}
              <code className="font-mono-tabular text-[var(--ink-primary)]">.env.local</code> (y en las Environment Variables de Vercel si está desplegado).
            </li>
            <li>
              Reinicia el servidor o redespliega, pulsa <strong>Probar conexión</strong> y elige en qué calendario de tu iPhone quieres recibir los exámenes.
            </li>
          </ol>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Preferencias */}
        <div className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] p-4 sm:p-5 rounded-[2px] flex flex-col gap-4 h-fit">
          <div>
            <h3 className="text-sm font-bold text-[var(--ink-primary)] m-0">
              Preferencias de envío
            </h3>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5 m-0">
              Controla qué eventos se crean en tu iPhone y cuándo avisan.
            </p>
          </div>

          <form onSubmit={handleSaveConfig} className="flex flex-col gap-3.5">
            <label className="flex items-start gap-2.5 p-2.5 rounded-[2px] bg-[var(--bg-inset)] border border-[var(--rule-hairline)] cursor-pointer">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[var(--sig-active)] cursor-pointer"
              />
              <span className="flex flex-col">
                <span className="text-xs font-semibold text-[var(--ink-primary)]">
                  Sincronización automática
                </span>
                <span className="text-[11px] text-[var(--ink-muted)]">
                  Actualiza iCloud al crear, editar, mover o borrar eventos.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 p-2.5 rounded-[2px] bg-[var(--bg-inset)] border border-[var(--rule-hairline)] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyExams}
                onChange={(e) => setOnlyExams(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[var(--sig-active)] cursor-pointer"
              />
              <span className="flex flex-col">
                <span className="text-xs font-semibold text-[var(--ink-primary)]">
                  Solo exámenes
                </span>
                <span className="text-[11px] text-[var(--ink-muted)]">
                  Desmárcalo si también quieres tareas, proyectos y avisos en el iPhone.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 p-2.5 rounded-[2px] bg-[var(--bg-inset)] border border-[var(--rule-hairline)] cursor-pointer">
              <input
                type="checkbox"
                checked={includeSchoolCalendar}
                onChange={(e) => setIncludeSchoolCalendar(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[var(--sig-active)] cursor-pointer"
              />
              <span className="flex flex-col">
                <span className="text-xs font-semibold text-[var(--ink-primary)]">
                  Incluir festivos y vacaciones escolares
                </span>
                <span className="text-[11px] text-[var(--ink-muted)]">
                  Inicio/fin de curso (9 sep – 17 jun), fiestas laborales, no lectivos, Navidad y Semana Santa (sin avisos).
                </span>
              </span>
            </label>

            <div>
              <label
                htmlFor="icloud-calendar-select"
                className="text-xs font-semibold text-[var(--ink-secondary)] block mb-1"
              >
                Calendario destino en iCloud
              </label>
              {calendars.length > 0 ? (
                <select
                  id="icloud-calendar-select"
                  value={calendarUrl}
                  onChange={(e) => {
                    const url = e.target.value;
                    setCalendarUrl(url);
                    const found = calendars.find((c) => c.url === url);
                    setCalendarName(found?.displayName ?? '');
                  }}
                  className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[2px] px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)] cursor-pointer"
                >
                  {calendars.map((cal) => (
                    <option key={cal.url} value={cal.url}>
                      {cal.displayName}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[2px] px-3 py-2 text-xs text-[var(--ink-secondary)] flex items-center justify-between gap-2">
                  <span className="truncate">
                    {calendarName || 'Auto-detectar en el primer envío'}
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[var(--ink-muted)] shrink-0">
                    {calendarUrl ? 'Vinculado' : 'Auto'}
                  </span>
                </div>
              )}
              <p className="text-[11px] text-[var(--ink-muted)] mt-1 mb-0">
                Pulsa &ldquo;Probar conexión&rdquo; arriba para elegir entre tus calendarios de iCloud.
              </p>
            </div>

            <div>
              <label
                htmlFor="icloud-reminder-select"
                className="text-xs font-semibold text-[var(--ink-secondary)] block mb-1"
              >
                Notificación en iPhone
              </label>
              <select
                id="icloud-reminder-select"
                value={reminderMinutes}
                onChange={(e) => setReminderMinutes(Number(e.target.value))}
                className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[2px] px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)] cursor-pointer"
              >
                {REMINDER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={isSaving}
              className="mt-1 w-full py-2.5 px-4 rounded-[2px] bg-[var(--sig-active)] hover:bg-[var(--sig-active-hover)] text-[var(--sig-active-ink)] text-xs font-bold transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Save size={14} />
              {isSaving ? 'Guardando...' : 'Guardar preferencias'}
            </button>
          </form>

          {data.hasCredentials && data.enabled && allTrackedEvents.length > 0 && (
            <button
              type="button"
              onClick={() => handleBatchSync(true)}
              disabled={isBatchSyncing || isTesting}
              className="w-full py-2 px-3 rounded-[2px] bg-[var(--bg-inset)] hover:bg-[var(--bg-elevated)] border border-[var(--rule-medium)] text-[11px] font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer disabled:opacity-50"
            >
              Forzar resincronización completa ({allTrackedEvents.length})
            </button>
          )}
        </div>

        {/* Estado por evento */}
        <div className="lg:col-span-2 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[var(--ink-primary)] m-0">
                Eventos sincronizables ({visibleEvents.length})
              </h3>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5 m-0">
                Estado de sincronización en tu iCloud · {pendingCount} pendiente(s)
                {errorCount > 0 ? ` · ${errorCount} con error` : ''}
              </p>
            </div>

            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTableFilter('all')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-[2px] border cursor-pointer ${
                  tableFilter === 'all'
                    ? 'bg-[var(--ink-primary)] text-[var(--bg-panel)] border-[var(--ink-primary)]'
                    : 'bg-[var(--bg-panel)] text-[var(--ink-secondary)] border-[var(--rule-medium)]'
                }`}
              >
                Todo ({allTrackedEvents.length})
              </button>
              <button
                type="button"
                onClick={() => setTableFilter('academic')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-[2px] border cursor-pointer ${
                  tableFilter === 'academic'
                    ? 'bg-[var(--ink-primary)] text-[var(--bg-panel)] border-[var(--ink-primary)]'
                    : 'bg-[var(--bg-panel)] text-[var(--ink-secondary)] border-[var(--rule-medium)]'
                }`}
              >
                {data.onlyExams ? 'Exámenes' : 'Agenda'} ({data.events.length})
              </button>
              <button
                type="button"
                onClick={() => setTableFilter('school')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-[2px] border cursor-pointer ${
                  tableFilter === 'school'
                    ? 'bg-[var(--ink-primary)] text-[var(--bg-panel)] border-[var(--ink-primary)]'
                    : 'bg-[var(--bg-panel)] text-[var(--ink-secondary)] border-[var(--rule-medium)]'
                }`}
              >
                Festivos ({data.schoolEvents.length})
              </button>
            </div>
          </div>

          {visibleEvents.length === 0 ? (
            <div className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[2px] p-5 text-xs text-[var(--ink-muted)]">
              No hay eventos en esta vista todavía.
            </div>
          ) : (
            <div className="w-full overflow-x-auto bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[2px]">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[var(--bg-inset)] font-mono-tabular text-xs text-[var(--ink-muted)] border-b border-[var(--rule-medium)]">
                    <th className="py-2.5 px-3 font-semibold">Fecha</th>
                    <th className="py-2.5 px-3 font-semibold">Evento</th>
                    <th className="py-2.5 px-3 font-semibold">Estado iCloud</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--rule-hairline)]">
                  {visibleEvents.map((ev) => {
                    const mod =
                      ev.subjectId !== 'general'
                        ? SUBJECT_MAP[ev.subjectId as SubjectId]
                        : undefined;
                    const typeMeta = EVENT_TYPE_META[ev.type as keyof typeof EVENT_TYPE_META];
                    const typeLabel =
                      typeMeta?.label ?? SCHOOL_TYPE_LABELS[ev.type] ?? ev.type;
                    const isRowSyncing = syncingEventIds.has(ev.id);

                    return (
                      <tr key={ev.id} className="hover:bg-[var(--bg-elevated)] transition-colors">
                        <td className="py-2.5 px-3 font-mono-tabular text-xs text-[var(--ink-secondary)] whitespace-nowrap">
                          {formatDisplayDate(ev.date)}
                          {ev.endDate && ev.endDate !== ev.date && (
                            <span className="text-[var(--ink-muted)]">
                              {' '}→ {formatDisplayDate(ev.endDate)}
                            </span>
                          )}
                          {ev.time && (
                            <span className="text-[var(--ink-muted)]"> · {ev.time}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex flex-col">
                            <span className="font-semibold text-[var(--ink-primary)]">
                              {mod ? `[${mod.code}] ` : '[DM2A] '}
                              {ev.title}
                            </span>
                            <span className="text-[11px] text-[var(--ink-muted)]">
                              {typeLabel}
                              {ev.completed ? ' · Completado' : ''}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          {ev.icloudSyncError ? (
                            <div className="flex flex-col gap-0.5">
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--sig-danger)]">
                                <AlertTriangle size={12} /> Error
                              </span>
                              <span className="text-[11px] text-[var(--ink-muted)] max-w-[220px] truncate" title={ev.icloudSyncError}>
                                {ev.icloudSyncError}
                              </span>
                            </div>
                          ) : ev.icloudSyncedAt && !ev.needsSync ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--sig-ok)]">
                              <CheckCircle2 size={12} />
                              Sincronizado
                            </span>
                          ) : (
                            <span className="text-[11px] font-semibold text-[var(--sig-warn)]">
                              Pendiente
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            disabled={!data.hasCredentials || isRowSyncing || isBatchSyncing}
                            onClick={() => handleSyncOne(ev.id)}
                            className="px-2.5 py-1 rounded-[2px] text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] bg-[var(--bg-inset)] hover:bg-[var(--bg-panel)] border border-[var(--rule-medium)] transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {isRowSyncing
                              ? 'Enviando...'
                              : ev.icloudSyncError
                              ? 'Reintentar'
                              : ev.needsSync
                              ? 'Enviar'
                              : 'Actualizar'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
