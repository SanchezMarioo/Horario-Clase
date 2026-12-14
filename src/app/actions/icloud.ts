'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import {
  PublicActionError,
  runAction,
  runActionWithMessage,
} from '@/lib/actionErrors';
import { verifySuperAdminAuth } from '@/lib/adminAuth';
import { cuidOrIdSchema, optionalPlainTextSchema } from '@/lib/validation';
import {
  discoverICloudCalendars,
  EVENT_ICLOUD_SELECT,
  fetchICloudDashboardData,
  getEffectiveICloudConfig,
  getICloudCredentials,
  isAllowedICloudUrl,
  syncAcademicEventToICloud,
  syncPendingEventsBatchToICloud,
  syncSchoolEventToICloud,
} from '@/lib/icloudCaldav';
import { getSchoolCalendarAsFeedEvents } from '@/data/academicCalendarData';
import type { ActionResult } from '@/types/actions';
import type {
  ICloudBatchSyncResult,
  ICloudCalendarOption,
  ICloudSyncDashboardData,
} from '@/types/icloud';

const updateICloudConfigSchema = z.object({
  enabled: z.boolean(),
  onlyExams: z.boolean(),
  includeSchoolCalendar: z.boolean().default(true),
  calendarUrl: z
    .string()
    .trim()
    .max(500, 'URL demasiado larga')
    .refine((val) => val === '' || isAllowedICloudUrl(val), 'URL de calendario iCloud inválida')
    .nullish(),
  calendarName: optionalPlainTextSchema(120, 'El nombre del calendario'),
  reminderMinutes: z
    .number()
    .int()
    .refine(
      (v) => [0, 30, 60, 120, 1440, 2880].includes(v),
      'Intervalo de recordatorio no válido'
    ),
});

export async function getICloudDashboardAction(): Promise<
  ActionResult<ICloudSyncDashboardData>
> {
  return runAction(async () => {
    await verifySuperAdminAuth({ key: 'icloud:read', max: 40 });
    return fetchICloudDashboardData();
  }, 'Error al consultar la configuración de iCloud');
}

export async function testICloudConnectionAction(): Promise<
  ActionResult<{
    calendars: ICloudCalendarOption[];
    selectedCalendarUrl: string | null;
    selectedCalendarName: string | null;
  }>
> {
  return runActionWithMessage(async () => {
    const { userEmail } = await verifySuperAdminAuth({ key: 'icloud:test', max: 15 });
    const creds = getICloudCredentials();
    if (!creds.configured) {
      throw new PublicActionError(
        'Faltan ICLOUD_EMAIL o ICLOUD_APP_PASSWORD en las variables de entorno del servidor.'
      );
    }

    let calendars: ICloudCalendarOption[];
    try {
      calendars = await discoverICloudCalendars(creds);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Error de conexión con iCloud';
      await prisma.iCloudSyncConfig.upsert({
        where: { id: 'default' },
        update: { lastSyncError: msg, updatedBy: userEmail },
        create: {
          id: 'default',
          enabled: true,
          onlyExams: true,
          reminderMinutes: 1440,
          lastSyncError: msg,
          updatedBy: userEmail,
        },
      });
      throw new PublicActionError(
        msg.includes('401') || msg.toLowerCase().includes('invalid credentials')
          ? 'Credenciales rechazadas por Apple iCloud. Comprueba tu Apple ID y tu contraseña específica de aplicación.'
          : `No se pudo conectar con iCloud CalDAV: ${msg}`
      );
    }

    if (calendars.length === 0) {
      throw new PublicActionError(
        'Conexión establecida, pero no se encontró ningún calendario de eventos en tu cuenta iCloud.'
      );
    }

    const currentConfig = await getEffectiveICloudConfig();
    const stillExists = currentConfig.calendarUrl
      ? calendars.find((c) => c.url === currentConfig.calendarUrl)
      : undefined;

    const preferredByName = (currentConfig.calendarName || creds.defaultCalendarName)
      ?.trim()
      .toLowerCase();
    const matchedByName = preferredByName
      ? calendars.find((c) => c.displayName.trim().toLowerCase() === preferredByName)
      : undefined;

    const selected =
      stillExists ??
      matchedByName ??
      calendars.find((c) =>
        ['calendario', 'calendar', 'home', 'casa', 'personal'].includes(
          c.displayName.trim().toLowerCase()
        )
      ) ??
      calendars[0];

    await prisma.iCloudSyncConfig.upsert({
      where: { id: 'default' },
      update: {
        calendarUrl: selected.url,
        calendarName: selected.displayName,
        lastSyncError: null,
        updatedBy: userEmail,
      },
      create: {
        id: 'default',
        enabled: currentConfig.enabled,
        onlyExams: currentConfig.onlyExams,
        includeSchoolCalendar: currentConfig.includeSchoolCalendar,
        calendarUrl: selected.url,
        calendarName: selected.displayName,
        reminderMinutes: currentConfig.reminderMinutes,
        lastSyncError: null,
        updatedBy: userEmail,
      },
    });

    revalidatePath('/admin');

    return {
      data: {
        calendars,
        selectedCalendarUrl: selected.url,
        selectedCalendarName: selected.displayName,
      },
      message: `Conexión correcta. ${calendars.length} calendario(s) encontrado(s) en iCloud.`,
    };
  }, 'No se pudo probar la conexión con iCloud');
}

export async function updateICloudConfigAction(
  input: unknown
): Promise<ActionResult<ICloudSyncDashboardData>> {
  return runActionWithMessage(async () => {
    const { userEmail } = await verifySuperAdminAuth({ key: 'icloud:config', max: 20 });
    const parsed = updateICloudConfigSchema.parse(input);

    const normalizedUrl = parsed.calendarUrl ? parsed.calendarUrl : null;

    await prisma.iCloudSyncConfig.upsert({
      where: { id: 'default' },
      update: {
        enabled: parsed.enabled,
        onlyExams: parsed.onlyExams,
        includeSchoolCalendar: parsed.includeSchoolCalendar,
        calendarUrl: normalizedUrl,
        calendarName: parsed.calendarName ?? null,
        reminderMinutes: parsed.reminderMinutes,
        updatedBy: userEmail,
      },
      create: {
        id: 'default',
        enabled: parsed.enabled,
        onlyExams: parsed.onlyExams,
        includeSchoolCalendar: parsed.includeSchoolCalendar,
        calendarUrl: normalizedUrl,
        calendarName: parsed.calendarName ?? null,
        reminderMinutes: parsed.reminderMinutes,
        updatedBy: userEmail,
      },
    });

    revalidatePath('/admin');
    const dashboard = await fetchICloudDashboardData();

    return {
      data: dashboard,
      message: 'Preferencias de sincronización con iCloud guardadas.',
    };
  }, 'Error al guardar la configuración de iCloud');
}

export async function syncAllExamsToICloudAction(options?: {
  forceAll?: boolean;
}): Promise<ActionResult<ICloudBatchSyncResult>> {
  return runActionWithMessage(async () => {
    await verifySuperAdminAuth({ key: 'icloud:sync-batch', max: 10 });

    let result: ICloudBatchSyncResult;
    try {
      result = await syncPendingEventsBatchToICloud({
        forceAll: Boolean(options?.forceAll),
      });
    } catch (error) {
      throw new PublicActionError(
        error instanceof Error ? error.message : 'No se pudo sincronizar con iCloud.'
      );
    }

    revalidatePath('/admin');

    const summary =
      result.failedCount > 0
        ? `Sincronizados ${result.syncedCount}, con ${result.failedCount} error(es).`
        : result.syncedCount === 0
        ? 'Todos los exámenes ya estaban sincronizados con tu iCloud.'
        : `${result.syncedCount} evento(s) sincronizado(s) con tu iCloud.`;

    return {
      data: result,
      message: summary,
    };
  }, 'Error al sincronizar exámenes con iCloud');
}

export async function syncSingleEventToICloudAction(
  eventId: string
): Promise<ActionResult<{ status: string }>> {
  return runActionWithMessage(async () => {
    await verifySuperAdminAuth({ key: 'icloud:sync-one', max: 30 });
    const safeId = cuidOrIdSchema.parse(eventId);

    if (safeId.startsWith('school-')) {
      const schoolEvent = getSchoolCalendarAsFeedEvents().find((e) => e.id === safeId);
      if (!schoolEvent) {
        throw new PublicActionError('Evento escolar no encontrado.');
      }

      const outcome = await syncSchoolEventToICloud(safeId);
      revalidatePath('/admin');

      if (outcome.status === 'unconfigured') {
        throw new PublicActionError(
          'Faltan ICLOUD_EMAIL o ICLOUD_APP_PASSWORD en el servidor.'
        );
      }
      if (outcome.status === 'error') {
        throw new PublicActionError(outcome.error);
      }

      return {
        data: { status: outcome.status },
        message:
          outcome.status === 'synced'
            ? `"${schoolEvent.title}" enviado a tu calendario de iCloud.`
            : `"${schoolEvent.title}" omitido según las preferencias actuales.`,
      };
    }

    const event = await prisma.academicEvent.findUnique({
      where: { id: safeId },
      select: EVENT_ICLOUD_SELECT,
    });

    if (!event) {
      throw new PublicActionError('Evento no encontrado.');
    }

    const outcome = await syncAcademicEventToICloud(event);
    revalidatePath('/admin');

    if (outcome.status === 'unconfigured') {
      throw new PublicActionError(
        'Faltan ICLOUD_EMAIL o ICLOUD_APP_PASSWORD en el servidor.'
      );
    }
    if (outcome.status === 'error') {
      throw new PublicActionError(outcome.error);
    }

    return {
      data: { status: outcome.status },
      message:
        outcome.status === 'synced'
          ? `"${event.title}" enviado a tu calendario de iCloud.`
          : `"${event.title}" omitido según el filtro actual.`,
    };
  }, 'Error al sincronizar el evento con iCloud');
}
