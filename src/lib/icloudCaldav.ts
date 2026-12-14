import 'server-only';
import { DAVClient } from 'tsdav';
import type { DAVCalendar } from 'tsdav';
import { prisma } from '@/lib/prisma';
import { SUBJECT_MAP } from '@/data/scheduleData';
import { getSchoolCalendarAsFeedEvents } from '@/data/academicCalendarData';
import type { SubjectId } from '@/types/schedule';
import {
  buildCalendarEventIcs,
  getEventIcloudFilename,
  getEventIcloudUid,
  type ICloudSubjectInfo,
  type ICloudSyncableEvent,
} from '@/lib/icloudCalendarIcs';
import type {
  ICloudBatchSyncResult,
  ICloudCalendarOption,
  ICloudSyncDashboardData,
} from '@/types/icloud';

const ICLOUD_CALDAV_SERVER = 'https://caldav.icloud.com';
const ICLOUD_CONFIG_ID = 'default';
const ICLOUD_REQUEST_TIMEOUT_MS = 10_000;

export interface ICloudEnvCredentials {
  configured: boolean;
  email: string;
  appPassword: string;
  defaultCalendarName: string;
  timezone: string;
}

export interface EffectiveICloudConfig {
  enabled: boolean;
  onlyExams: boolean;
  includeSchoolCalendar: boolean;
  calendarUrl: string | null;
  calendarName: string | null;
  reminderMinutes: number;
  lastSyncAt: Date | null;
  lastSyncError: string | null;
}

export type SingleEventSyncOutcome =
  | { status: 'synced'; objectUrl: string }
  | { status: 'deleted' }
  | { status: 'skipped' }
  | { status: 'unconfigured' }
  | { status: 'error'; error: string };

/**
 * Lee las credenciales de iCloud exclusivamente desde variables de entorno del servidor.
 */
export function getICloudCredentials(): ICloudEnvCredentials {
  const email = process.env.ICLOUD_EMAIL?.trim() || '';
  const appPassword = process.env.ICLOUD_APP_PASSWORD?.trim() || '';
  const defaultCalendarName = process.env.ICLOUD_CALENDAR_NAME?.trim() || '';
  const timezone = process.env.ICLOUD_TIMEZONE?.trim() || 'Europe/Madrid';

  return {
    configured: Boolean(email && appPassword),
    email,
    appPassword,
    defaultCalendarName,
    timezone,
  };
}

export function maskEmailForDisplay(email: string): string | null {
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0) return null;
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  const visible = local.length <= 2 ? local[0] : local.slice(0, 2);
  return `${visible}***@${domain}`;
}

/**
 * Valida que la URL pertenezca únicamente a un host HTTPS oficial de iCloud (protección SSRF).
 */
export function isAllowedICloudUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'icloud.com' || host.endsWith('.icloud.com');
  } catch {
    return false;
  }
}

function ensureTrailingSlash(url: string): string {
  return url.endsWith('/') ? url : `${url}/`;
}

function resolveCalendarObjectUrl(calendarUrl: string, filename: string): string {
  return new URL(`./${filename}`, ensureTrailingSlash(calendarUrl)).href;
}

function normalizeDisplayName(value: DAVCalendar['displayName']): string {
  if (typeof value === 'string') return value.trim() || 'Sin nombre';
  if (value && typeof value === 'object') {
    const maybeText = (value as { _text?: unknown })._text;
    if (typeof maybeText === 'string' && maybeText.trim()) {
      return maybeText.trim();
    }
  }
  return 'Calendario iCloud';
}

function normalizeEtag(etag: string | null): string | null {
  const trimmed = etag?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

function getSubjectInfo(subjectId: string): ICloudSubjectInfo | null {
  if (!subjectId || subjectId === 'general') return null;
  const mod = SUBJECT_MAP[subjectId as SubjectId];
  return mod ? { code: mod.code, name: mod.name } : null;
}

/**
 * Wrapper de fetch con timeout estricto y redirecciones seguras únicamente entre hosts *.icloud.com,
 * manteniendo el método HTTP y la cabecera Authorization en cambios de shard (caldav -> pXX-caldav).
 */
async function icloudFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const initialUrl =
    typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;

  if (!isAllowedICloudUrl(initialUrl)) {
    throw new Error('URL de CalDAV fuera de icloud.com bloqueada.');
  }

  const signal = init?.signal ?? AbortSignal.timeout(ICLOUD_REQUEST_TIMEOUT_MS);

  if (init?.redirect === 'manual') {
    return globalThis.fetch(initialUrl, { ...init, signal });
  }

  let currentUrl = initialUrl;
  const requestInit: RequestInit = { ...init, redirect: 'manual', signal };

  for (let hop = 0; hop < 5; hop++) {
    const response = await globalThis.fetch(currentUrl, requestInit);
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) return response;
      const nextUrl = new URL(location, currentUrl).href;
      if (!isAllowedICloudUrl(nextUrl)) {
        throw new Error('Redirección fuera de icloud.com bloqueada.');
      }
      currentUrl = nextUrl;
      continue;
    }
    return response;
  }

  throw new Error('Demasiadas redirecciones al conectar con iCloud CalDAV.');
}

function createICloudDavClient(email: string, appPassword: string): DAVClient {
  return new DAVClient({
    serverUrl: ICLOUD_CALDAV_SERVER,
    credentials: {
      username: email,
      password: appPassword,
    },
    authMethod: 'Basic',
    defaultAccountType: 'caldav',
    fetch: icloudFetch,
  });
}

function toSafeICloudErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  const lower = raw.toLowerCase();

  if (lower.includes('401') || lower.includes('unauthorized') || lower.includes('invalid credentials')) {
    return 'Credenciales de iCloud rechazadas (revisa ICLOUD_EMAIL e ICLOUD_APP_PASSWORD).';
  }
  if (lower.includes('403') || lower.includes('forbidden')) {
    return 'iCloud rechazó el permiso de escritura sobre el calendario seleccionado.';
  }
  if (lower.includes('429') || lower.includes('too many requests')) {
    return 'iCloud limitó temporalmente las peticiones. Inténtalo de nuevo en unos segundos.';
  }
  if (lower.includes('timeout') || lower.includes('aborted')) {
    return 'Tiempo de espera agotado al comunicar con iCloud CalDAV.';
  }
  if (raw.trim().length > 0 && raw.length <= 160 && !raw.includes('http')) {
    return raw.trim();
  }
  return 'No se pudo completar la sincronización con iCloud CalDAV.';
}

export function shouldEventSyncToICloud(
  event: Pick<ICloudSyncableEvent, 'type'>,
  config: Pick<EffectiveICloudConfig, 'enabled' | 'onlyExams'>
): boolean {
  if (!config.enabled) return false;
  return config.onlyExams ? event.type === 'exam' : true;
}

export async function getEffectiveICloudConfig(): Promise<EffectiveICloudConfig> {
  const envCreds = getICloudCredentials();
  const row = await prisma.iCloudSyncConfig.findUnique({
    where: { id: ICLOUD_CONFIG_ID },
  });

  if (!row) {
    return {
      enabled: true,
      onlyExams: true,
      includeSchoolCalendar: true,
      calendarUrl: null,
      calendarName: envCreds.defaultCalendarName || null,
      reminderMinutes: 1440,
      lastSyncAt: null,
      lastSyncError: null,
    };
  }

  return {
    enabled: row.enabled,
    onlyExams: row.onlyExams,
    includeSchoolCalendar: row.includeSchoolCalendar,
    calendarUrl: row.calendarUrl && isAllowedICloudUrl(row.calendarUrl) ? row.calendarUrl : null,
    calendarName: row.calendarName || envCreds.defaultCalendarName || null,
    reminderMinutes: row.reminderMinutes,
    lastSyncAt: row.lastSyncAt,
    lastSyncError: row.lastSyncError,
  };
}

/**
 * Descubre los calendarios de eventos (VEVENT) disponibles en la cuenta iCloud configurada.
 */
export async function discoverICloudCalendars(
  creds: ICloudEnvCredentials = getICloudCredentials()
): Promise<ICloudCalendarOption[]> {
  if (!creds.configured) {
    throw new Error('Faltan las variables ICLOUD_EMAIL o ICLOUD_APP_PASSWORD en el servidor.');
  }

  const client = createICloudDavClient(creds.email, creds.appPassword);
  await client.login();
  const rawCalendars = await client.fetchCalendars();

  const eventCalendars = rawCalendars
    .filter((cal) => {
      if (!cal.url || !isAllowedICloudUrl(cal.url)) return false;
      const lowerUrl = cal.url.toLowerCase();
      if (
        lowerUrl.includes('/inbox') ||
        lowerUrl.includes('/outbox') ||
        lowerUrl.includes('/notification')
      ) {
        return false;
      }
      const comps = cal.components ?? [];
      return comps.length === 0 || comps.includes('VEVENT');
    })
    .map((cal) => ({
      url: cal.url,
      displayName: normalizeDisplayName(cal.displayName),
      color: typeof cal.calendarColor === 'string' ? cal.calendarColor : null,
    }));

  return eventCalendars;
}

function selectPreferredCalendar(
  calendars: ICloudCalendarOption[],
  preferredName?: string | null
): ICloudCalendarOption {
  if (calendars.length === 0) {
    throw new Error('No se encontró ningún calendario compatible con eventos en iCloud.');
  }

  const normalizedPref = preferredName?.trim().toLowerCase();
  if (normalizedPref) {
    const exact = calendars.find((c) => c.displayName.trim().toLowerCase() === normalizedPref);
    if (exact) return exact;
  }

  const commonNames = ['calendario', 'calendar', 'casa', 'home', 'personal', 'trabajo', 'work'];
  for (const candidate of commonNames) {
    const match = calendars.find((c) => c.displayName.trim().toLowerCase() === candidate);
    if (match) return match;
  }

  return calendars[0];
}

async function resolveTargetCalendar(
  creds: ICloudEnvCredentials,
  config: EffectiveICloudConfig,
  forceDiscover = false
): Promise<{ url: string; name: string }> {
  if (!forceDiscover && config.calendarUrl && isAllowedICloudUrl(config.calendarUrl)) {
    return {
      url: config.calendarUrl,
      name: config.calendarName || 'Calendario iCloud',
    };
  }

  const calendars = await discoverICloudCalendars(creds);
  const chosen = selectPreferredCalendar(
    calendars,
    config.calendarName || creds.defaultCalendarName
  );

  await prisma.iCloudSyncConfig.upsert({
    where: { id: ICLOUD_CONFIG_ID },
    update: {
      calendarUrl: chosen.url,
      calendarName: chosen.displayName,
    },
    create: {
      id: ICLOUD_CONFIG_ID,
      enabled: config.enabled,
      onlyExams: config.onlyExams,
      includeSchoolCalendar: config.includeSchoolCalendar,
      calendarUrl: chosen.url,
      calendarName: chosen.displayName,
      reminderMinutes: config.reminderMinutes,
    },
  });

  return { url: chosen.url, name: chosen.displayName };
}

async function putEventToCalendar(
  client: DAVClient,
  calendarUrl: string,
  filename: string,
  iCalString: string
): Promise<{ response: Response; objectUrl: string }> {
  const objectUrl = resolveCalendarObjectUrl(calendarUrl, filename);
  let response = await client.createCalendarObject({
    calendar: { url: calendarUrl },
    iCalString,
    filename,
  });

  // Si ya existía en iCloud (412 por If-None-Match: *), sobrescribir de forma idempotente.
  if (response.status === 412) {
    response = await client.updateCalendarObject({
      calendarObject: {
        url: objectUrl,
        data: iCalString,
      },
    });
  }

  const location = response.headers.get('location');
  let resolvedUrl = objectUrl;
  if (location) {
    try {
      const candidate = new URL(location, objectUrl).href;
      if (isAllowedICloudUrl(candidate)) {
        resolvedUrl = candidate;
      }
    } catch {
      resolvedUrl = objectUrl;
    }
  }

  return { response, objectUrl: resolvedUrl };
}

async function deleteObjectIgnoringMissing(
  client: DAVClient,
  objectUrl: string,
  etag?: string | null
): Promise<Response> {
  let response = await client.deleteCalendarObject({
    calendarObject: {
      url: objectUrl,
      etag: etag || undefined,
    },
  });

  if (response.status === 412) {
    response = await client.deleteCalendarObject({
      calendarObject: {
        url: objectUrl,
      },
    });
  }

  return response;
}

async function recordSyncMetadata(params: {
  lastSyncAt?: Date;
  lastSyncError: string | null;
}): Promise<void> {
  try {
    await prisma.iCloudSyncConfig.upsert({
      where: { id: ICLOUD_CONFIG_ID },
      update: {
        ...(params.lastSyncAt ? { lastSyncAt: params.lastSyncAt } : {}),
        lastSyncError: params.lastSyncError,
      },
      create: {
        id: ICLOUD_CONFIG_ID,
        enabled: true,
        onlyExams: true,
        reminderMinutes: 1440,
        lastSyncAt: params.lastSyncAt ?? null,
        lastSyncError: params.lastSyncError,
      },
    });
  } catch (err) {
    console.error('Error registrando metadatos de sincronización iCloud:', err);
  }
}

export type AcademicEventWithICloud = ICloudSyncableEvent & {
  icloudObjectUrl: string | null;
  icloudEtag: string | null;
  icloudSyncedAt?: Date | null;
  icloudSyncError?: string | null;
};

async function upsertICalObjectToCalendar(params: {
  creds: ICloudEnvCredentials;
  config: EffectiveICloudConfig;
  client: DAVClient;
  filename: string;
  iCalString: string;
  existingObjectUrl?: string | null;
  existingEtag?: string | null;
}): Promise<{ objectUrl: string; etag: string | null }> {
  const { creds, config, client, filename, iCalString, existingObjectUrl, existingEtag } = params;
  let target = await resolveTargetCalendar(creds, config, false);
  let finalObjectUrl = '';
  let response: Response;

  const existingUrl =
    existingObjectUrl && isAllowedICloudUrl(existingObjectUrl) ? existingObjectUrl : null;
  const isSameCalendar = Boolean(
    existingUrl && existingUrl.startsWith(ensureTrailingSlash(target.url))
  );

  if (existingUrl && isSameCalendar) {
    finalObjectUrl = existingUrl;
    response = await client.updateCalendarObject({
      calendarObject: {
        url: existingUrl,
        data: iCalString,
        etag: existingEtag || undefined,
      },
    });

    if (response.status === 412) {
      response = await client.updateCalendarObject({
        calendarObject: {
          url: existingUrl,
          data: iCalString,
        },
      });
    }

    // Si fue borrado en el iPhone o dejó de existir, volver a crearlo en el calendario configurado.
    if (response.status === 404 || response.status === 410) {
      const created = await putEventToCalendar(client, target.url, filename, iCalString);
      response = created.response;
      finalObjectUrl = created.objectUrl;
    }
  } else {
    // Si el superadmin cambió de calendario destino, eliminar la copia del calendario anterior.
    if (existingUrl) {
      try {
        await deleteObjectIgnoringMissing(client, existingUrl, existingEtag);
      } catch (moveErr) {
        console.warn('No se pudo retirar el evento del calendario anterior de iCloud:', moveErr);
      }
    }

    const created = await putEventToCalendar(client, target.url, filename, iCalString);
    response = created.response;
    finalObjectUrl = created.objectUrl;

    // Si el calendarUrl cacheado dejó de existir en iCloud, redescubrir una vez y reintentar.
    if (response.status === 404 || response.status === 410) {
      target = await resolveTargetCalendar(creds, config, true);
      const retried = await putEventToCalendar(client, target.url, filename, iCalString);
      response = retried.response;
      finalObjectUrl = retried.objectUrl;
    }
  }

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} ${response.statusText}`);
  }

  return {
    objectUrl: finalObjectUrl,
    etag: normalizeEtag(response.headers.get('etag')),
  };
}

/**
 * Sincroniza (crea, actualiza o retira si ya no aplica) un AcademicEvent con iCloud CalDAV.
 * Nunca lanza excepciones para no bloquear la operación principal en PostgreSQL.
 */
export async function syncAcademicEventToICloud(
  event: AcademicEventWithICloud,
  preloadedConfig?: EffectiveICloudConfig
): Promise<SingleEventSyncOutcome> {
  const creds = getICloudCredentials();
  if (!creds.configured) {
    return { status: 'unconfigured' };
  }

  const config = preloadedConfig ?? (await getEffectiveICloudConfig());
  const client = createICloudDavClient(creds.email, creds.appPassword);

  if (!shouldEventSyncToICloud(event, config)) {
    // Si antes estaba sincronizado como examen y ahora cambió a otro tipo con onlyExams activo, retirarlo de iCloud.
    if (config.enabled && event.icloudObjectUrl && isAllowedICloudUrl(event.icloudObjectUrl)) {
      try {
        const res = await deleteObjectIgnoringMissing(
          client,
          event.icloudObjectUrl,
          event.icloudEtag
        );
        if (res.ok || res.status === 404 || res.status === 410) {
          await prisma.academicEvent.update({
            where: { id: event.id },
            data: {
              icloudObjectUrl: null,
              icloudEtag: null,
              icloudSyncedAt: null,
              icloudSyncError: null,
            },
          });
          return { status: 'deleted' };
        }
      } catch (err) {
        console.error('Error retirando evento de iCloud tras cambio de tipo:', err);
      }
    }
    return { status: 'skipped' };
  }

  const uid = getEventIcloudUid(event);
  const filename = getEventIcloudFilename(uid);
  const iCalString = buildCalendarEventIcs(event, {
    timezone: creds.timezone,
    reminderMinutes: config.reminderMinutes,
    subjectInfo: getSubjectInfo(event.subjectId),
  });

  try {
    const { objectUrl, etag } = await upsertICalObjectToCalendar({
      creds,
      config,
      client,
      filename,
      iCalString,
      existingObjectUrl: event.icloudObjectUrl,
      existingEtag: event.icloudEtag,
    });

    const now = new Date();
    await prisma.academicEvent.update({
      where: { id: event.id },
      data: {
        icloudUid: uid,
        icloudObjectUrl: objectUrl,
        icloudEtag: etag,
        icloudSyncedAt: now,
        icloudSyncError: null,
      },
    });

    await recordSyncMetadata({ lastSyncAt: now, lastSyncError: null });
    return { status: 'synced', objectUrl };
  } catch (error) {
    const safeMessage = toSafeICloudErrorMessage(error);
    console.error('Error sincronizando evento con iCloud CalDAV:', error);

    try {
      await prisma.academicEvent.update({
        where: { id: event.id },
        data: { icloudSyncError: safeMessage },
      });
    } catch (dbErr) {
      console.error('Error guardando icloudSyncError:', dbErr);
    }

    await recordSyncMetadata({ lastSyncError: safeMessage });
    return { status: 'error', error: safeMessage };
  }
}

/**
 * Sincroniza un festivo, día no lectivo o periodo de vacaciones del calendario escolar oficial con iCloud CalDAV.
 */
export async function syncSchoolEventToICloud(
  entryId: string,
  preloadedConfig?: EffectiveICloudConfig,
  preloadedRow?: { objectUrl: string | null; etag: string | null } | null
): Promise<SingleEventSyncOutcome> {
  const schoolEvent = getSchoolCalendarAsFeedEvents().find((e) => e.id === entryId);
  if (!schoolEvent) {
    return { status: 'skipped' };
  }

  const creds = getICloudCredentials();
  if (!creds.configured) {
    return { status: 'unconfigured' };
  }

  const config = preloadedConfig ?? (await getEffectiveICloudConfig());
  const existingRow =
    preloadedRow !== undefined
      ? preloadedRow
      : await prisma.iCloudSchoolEventSync.findUnique({
          where: { entryId },
          select: { objectUrl: true, etag: true },
        });

  const client = createICloudDavClient(creds.email, creds.appPassword);

  if (!config.enabled || !config.includeSchoolCalendar) {
    if (config.enabled && existingRow?.objectUrl && isAllowedICloudUrl(existingRow.objectUrl)) {
      try {
        const res = await deleteObjectIgnoringMissing(
          client,
          existingRow.objectUrl,
          existingRow.etag
        );
        if (res.ok || res.status === 404 || res.status === 410) {
          await prisma.iCloudSchoolEventSync.delete({ where: { entryId } });
          return { status: 'deleted' };
        }
      } catch (err) {
        console.error('Error retirando evento escolar de iCloud:', err);
      }
    }
    return { status: 'skipped' };
  }

  const uid = getEventIcloudUid(schoolEvent);
  const filename = getEventIcloudFilename(uid);
  const iCalString = buildCalendarEventIcs(schoolEvent, {
    timezone: creds.timezone,
    reminderMinutes: 0,
    subjectInfo: null,
  });

  try {
    const { objectUrl, etag } = await upsertICalObjectToCalendar({
      creds,
      config,
      client,
      filename,
      iCalString,
      existingObjectUrl: existingRow?.objectUrl,
      existingEtag: existingRow?.etag,
    });

    const now = new Date();
    await prisma.iCloudSchoolEventSync.upsert({
      where: { entryId },
      update: {
        objectUrl,
        etag,
        syncedAt: now,
        syncError: null,
      },
      create: {
        entryId,
        objectUrl,
        etag,
        syncedAt: now,
        syncError: null,
      },
    });

    await recordSyncMetadata({ lastSyncAt: now, lastSyncError: null });
    return { status: 'synced', objectUrl };
  } catch (error) {
    const safeMessage = toSafeICloudErrorMessage(error);
    console.error('Error sincronizando evento escolar con iCloud CalDAV:', error);

    try {
      await prisma.iCloudSchoolEventSync.upsert({
        where: { entryId },
        update: { syncError: safeMessage },
        create: { entryId, syncError: safeMessage },
      });
    } catch (dbErr) {
      console.error('Error guardando syncError escolar:', dbErr);
    }

    await recordSyncMetadata({ lastSyncError: safeMessage });
    return { status: 'error', error: safeMessage };
  }
}

/**
 * Elimina un evento previamente sincronizado de iCloud CalDAV.
 */
export async function deleteAcademicEventFromICloud(snapshot: {
  id: string;
  icloudObjectUrl: string | null;
  icloudEtag: string | null;
}): Promise<SingleEventSyncOutcome> {
  if (!snapshot.icloudObjectUrl || !isAllowedICloudUrl(snapshot.icloudObjectUrl)) {
    return { status: 'skipped' };
  }

  const creds = getICloudCredentials();
  if (!creds.configured) {
    return { status: 'unconfigured' };
  }

  try {
    const client = createICloudDavClient(creds.email, creds.appPassword);
    const response = await deleteObjectIgnoringMissing(
      client,
      snapshot.icloudObjectUrl,
      snapshot.icloudEtag
    );

    if (!response.ok && response.status !== 404 && response.status !== 410) {
      throw new Error(`HTTP ${response.status} ${response.statusText}`);
    }

    await recordSyncMetadata({ lastSyncAt: new Date(), lastSyncError: null });
    return { status: 'deleted' };
  } catch (error) {
    const safeMessage = toSafeICloudErrorMessage(error);
    console.error('Error eliminando evento de iCloud CalDAV:', error);
    await recordSyncMetadata({ lastSyncError: safeMessage });
    return { status: 'error', error: safeMessage };
  }
}

export const EVENT_ICLOUD_SELECT = {
  id: true,
  title: true,
  type: true,
  subjectId: true,
  date: true,
  time: true,
  description: true,
  priority: true,
  completed: true,
  isOfficial: true,
  icloudUid: true,
  icloudObjectUrl: true,
  icloudEtag: true,
  icloudSyncedAt: true,
  icloudSyncError: true,
  createdAt: true,
  updatedAt: true,
} as const;

/**
 * Sincroniza en lote los eventos existentes que correspondan según la configuración actual.
 */
export async function syncPendingEventsBatchToICloud(options?: {
  forceAll?: boolean;
}): Promise<ICloudBatchSyncResult> {
  const creds = getICloudCredentials();
  if (!creds.configured) {
    throw new Error('Configura ICLOUD_EMAIL e ICLOUD_APP_PASSWORD en el entorno antes de sincronizar.');
  }

  const config = await getEffectiveICloudConfig();
  if (!config.enabled) {
    throw new Error('La sincronización automática con iCloud está pausada.');
  }

  // Asegurar que tenemos el calendarUrl resuelto una sola vez antes del bucle.
  await resolveTargetCalendar(creds, config, false);
  const freshConfig = await getEffectiveICloudConfig();

  const [events, schoolSyncRows] = await Promise.all([
    prisma.academicEvent.findMany({
      where: freshConfig.onlyExams ? { type: 'exam' } : undefined,
      orderBy: [{ date: 'asc' }, { time: 'asc' }],
      take: 250,
      select: EVENT_ICLOUD_SELECT,
    }),
    prisma.iCloudSchoolEventSync.findMany({
      select: {
        entryId: true,
        objectUrl: true,
        etag: true,
        syncedAt: true,
        syncError: true,
      },
    }),
  ]);

  const schoolSyncMap = new Map(schoolSyncRows.map((row) => [row.entryId, row]));
  const schoolFeedEvents = getSchoolCalendarAsFeedEvents();

  const targets = options?.forceAll
    ? events
    : events.filter(
        (ev) =>
          !ev.icloudSyncedAt ||
          Boolean(ev.icloudSyncError) ||
          ev.updatedAt.getTime() > ev.icloudSyncedAt.getTime() + 1000
      );

  let syncedCount = 0;
  let failedCount = 0;
  let skippedCount = events.length - targets.length;
  let lastError: string | null = null;

  for (const ev of targets) {
    const result = await syncAcademicEventToICloud(ev, freshConfig);
    if (result.status === 'synced' || result.status === 'deleted') {
      syncedCount++;
    } else if (result.status === 'error') {
      failedCount++;
      lastError = result.error;
    } else {
      skippedCount++;
    }
  }

  if (freshConfig.includeSchoolCalendar) {
    for (const schoolEv of schoolFeedEvents) {
      const existing = schoolSyncMap.get(schoolEv.id) ?? null;
      const needsSync =
        options?.forceAll ||
        !existing?.syncedAt ||
        Boolean(existing.syncError);

      if (!needsSync) {
        skippedCount++;
        continue;
      }

      const result = await syncSchoolEventToICloud(schoolEv.id, freshConfig, existing);
      if (result.status === 'synced' || result.status === 'deleted') {
        syncedCount++;
      } else if (result.status === 'error') {
        failedCount++;
        lastError = result.error;
      } else {
        skippedCount++;
      }
    }
  } else {
    // Si el superadmin desactivó festivos/vacaciones y tenía copias previas en iCloud, retirarlas.
    for (const row of schoolSyncRows) {
      if (!row.objectUrl) continue;
      const result = await syncSchoolEventToICloud(row.entryId, freshConfig, row);
      if (result.status === 'deleted') {
        syncedCount++;
      } else if (result.status === 'error') {
        failedCount++;
        lastError = result.error;
      }
    }
  }

  return {
    totalChecked:
      events.length + (freshConfig.includeSchoolCalendar ? schoolFeedEvents.length : 0),
    syncedCount,
    failedCount,
    skippedCount,
    lastError,
  };
}

/**
 * Obtiene la vista completa de estado y configuración de iCloud exclusivamente para el Superadmin.
 */
export async function fetchICloudDashboardData(): Promise<ICloudSyncDashboardData> {
  const creds = getICloudCredentials();
  const config = await getEffectiveICloudConfig();

  const [events, schoolSyncRows] = await Promise.all([
    prisma.academicEvent.findMany({
      where: config.onlyExams ? { type: 'exam' } : undefined,
      orderBy: [{ date: 'asc' }, { time: 'asc' }],
      take: 150,
      select: {
        id: true,
        title: true,
        type: true,
        subjectId: true,
        date: true,
        time: true,
        completed: true,
        icloudSyncedAt: true,
        icloudSyncError: true,
        updatedAt: true,
      },
    }),
    prisma.iCloudSchoolEventSync.findMany({
      select: {
        entryId: true,
        syncedAt: true,
        syncError: true,
      },
    }),
  ]);

  const schoolSyncMap = new Map(schoolSyncRows.map((row) => [row.entryId, row]));
  const schoolEvents = config.includeSchoolCalendar
    ? getSchoolCalendarAsFeedEvents().map((ev) => {
        const state = schoolSyncMap.get(ev.id);
        const needsSync = !state?.syncedAt || Boolean(state.syncError);
        return {
          id: ev.id,
          title: ev.title,
          type: ev.type,
          subjectId: ev.subjectId,
          date: ev.date,
          endDate: ev.endDate ?? null,
          time: null,
          completed: false,
          isSchoolCalendar: true,
          icloudSyncedAt: state?.syncedAt ? state.syncedAt.toISOString() : null,
          icloudSyncError: state?.syncError ?? null,
          needsSync,
        };
      })
    : [];

  return {
    hasCredentials: creds.configured,
    maskedEmail: creds.configured ? maskEmailForDisplay(creds.email) : null,
    timezone: creds.timezone,
    enabled: config.enabled,
    onlyExams: config.onlyExams,
    includeSchoolCalendar: config.includeSchoolCalendar,
    calendarUrl: config.calendarUrl,
    calendarName: config.calendarName,
    reminderMinutes: config.reminderMinutes,
    lastSyncAt: config.lastSyncAt ? config.lastSyncAt.toISOString() : null,
    lastSyncError: config.lastSyncError,
    events: events.map((ev) => ({
      id: ev.id,
      title: ev.title,
      type: ev.type,
      subjectId: ev.subjectId,
      date: ev.date,
      time: ev.time,
      completed: ev.completed,
      icloudSyncedAt: ev.icloudSyncedAt ? ev.icloudSyncedAt.toISOString() : null,
      icloudSyncError: ev.icloudSyncError,
      needsSync:
        !ev.icloudSyncedAt ||
        Boolean(ev.icloudSyncError) ||
        ev.updatedAt.getTime() > ev.icloudSyncedAt.getTime() + 1000,
    })),
    schoolEvents,
  };
}
