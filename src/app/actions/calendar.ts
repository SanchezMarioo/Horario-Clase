'use server';

import { auth } from '@clerk/nextjs/server';
import { z } from 'zod';
import { revalidatePath, updateTag } from 'next/cache';
import { CACHE_TAGS } from '@/lib/cacheTags';
import {
  PublicActionError,
  handlePrismaNotFound,
  runAction,
  runActionWithMessage,
} from '@/lib/actionErrors';
import { prisma } from '@/lib/prisma';
import { AcademicEvent } from '@/types/calendar';
import type { ActionResult } from '@/types/actions';
import { verifyAdminAuth } from '@/lib/adminAuth';
import { checkCallerRateLimit } from '@/lib/rateLimit';
import {
  fetchPublicEvents,
  mapPublicEvent,
} from '@/lib/calendarStore';
import {
  type AcademicEventWithICloud,
  type SingleEventSyncOutcome,
  deleteAcademicEventFromICloud,
  EVENT_ICLOUD_SELECT,
  syncAcademicEventToICloud,
} from '@/lib/icloudCaldav';
import {
  calendarDateSchema,
  calendarSubjectIdSchema,
  cuidOrIdSchema,
  optionalPlainTextSchema,
  optionalTimeSchema,
  plainTextSchema,
} from '@/lib/validation';

const createEventSchema = z.object({
  title: plainTextSchema(3, 100, 'El título'),
  type: z.enum(['exam', 'assignment', 'project', 'reminder'], {
    message: 'Tipo de evento inválido',
  }),
  subjectId: calendarSubjectIdSchema,
  date: calendarDateSchema,
  time: optionalTimeSchema,
  description: optionalPlainTextSchema(500, 'La descripción'),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  isOfficial: z.boolean().optional(),
});

const updateEventSchema = createEventSchema.extend({
  id: cuidOrIdSchema,
  completed: z.boolean().optional(),
});

const moveEventDateSchema = z.object({
  id: cuidOrIdSchema,
  date: calendarDateSchema,
});

function revalidateCalendar(): void {
  updateTag(CACHE_TAGS.calendar);
  revalidatePath('/');
  revalidatePath('/admin');
}

function buildSuperAdminSyncMessage(
  isSuper: boolean,
  outcome: SingleEventSyncOutcome,
  mode: 'upsert' | 'delete' = 'upsert'
): string | undefined {
  if (!isSuper) return undefined;

  if (mode === 'delete') {
    if (outcome.status === 'deleted') {
      return 'También se eliminó de tu calendario de iCloud.';
    }
    if (outcome.status === 'error') {
      return `Eliminado de la web, pero iCloud falló: ${outcome.error}`;
    }
    return undefined;
  }

  if (outcome.status === 'synced') {
    return 'Sincronizado automáticamente con tu iPhone (iCloud).';
  }
  if (outcome.status === 'deleted') {
    return 'Retirado de tu iCloud según el filtro actual.';
  }
  if (outcome.status === 'error') {
    return `Guardado en la web, pero iCloud falló: ${outcome.error}`;
  }
  return undefined;
}

/**
 * Obtener todos los eventos académicos (solo lectura pública cacheados, sin PII).
 */
export async function getEventsAction(): Promise<ActionResult<AcademicEvent[]>> {
  return runAction(async () => {
    const { userId } = await auth();
    await checkCallerRateLimit('calendar:get', userId ?? null, 60, 60_000);
    return fetchPublicEvents();
  }, 'Error al consultar el calendario');
}

/**
 * Crear un evento académico (Restringido exclusivamente a Administradores).
 */
export async function createEventAction(input: unknown): Promise<ActionResult<AcademicEvent>> {
  return runActionWithMessage(async () => {
    const { userId, userEmail, userName, isSuper } = await verifyAdminAuth({
      key: 'calendar:create',
      max: 30,
    });
    const validated = createEventSchema.parse(input);

    const created = await prisma.academicEvent.create({
      data: {
        title: validated.title,
        type: validated.type,
        subjectId: validated.subjectId,
        date: validated.date,
        time: validated.time ?? null,
        description: validated.description ?? null,
        priority: validated.priority,
        completed: false,
        isOfficial: Boolean(validated.isOfficial),
        authorId: userId,
        authorName: userName,
        authorEmail: userEmail,
      },
      select: EVENT_ICLOUD_SELECT,
    });

    const syncOutcome = await syncAcademicEventToICloud(created);
    revalidateCalendar();

    return {
      data: mapPublicEvent(created),
      message: buildSuperAdminSyncMessage(isSuper, syncOutcome, 'upsert'),
    };
  }, 'Error al guardar el evento');
}

/**
 * Eliminar un evento en una única consulta SQL (Restringido a Administradores).
 */
export async function deleteEventAction(id: string): Promise<ActionResult<boolean>> {
  return runActionWithMessage(async () => {
    const { isSuper } = await verifyAdminAuth({ key: 'calendar:delete', max: 30 });
    const safeId = cuidOrIdSchema.parse(id);

    const deleted = await handlePrismaNotFound(
      prisma.academicEvent.delete({
        where: { id: safeId },
        select: {
          id: true,
          icloudObjectUrl: true,
          icloudEtag: true,
        },
      }),
      'Evento no encontrado'
    );

    const deleteOutcome = await deleteAcademicEventFromICloud(deleted);
    revalidateCalendar();

    return {
      data: true,
      message: buildSuperAdminSyncMessage(isSuper, deleteOutcome, 'delete'),
    };
  }, 'Error al eliminar el evento');
}

/**
 * Alternar estado completado / pendiente en una única consulta SQL atómica (Restringido a Administradores).
 */
export async function toggleEventCompleteAction(id: string): Promise<ActionResult<boolean>> {
  return runActionWithMessage(async () => {
    const { isSuper } = await verifyAdminAuth({ key: 'calendar:toggle', max: 40 });
    const safeId = cuidOrIdSchema.parse(id);

    const rows = await prisma.$queryRaw<AcademicEventWithICloud[]>`
      UPDATE "AcademicEvent"
      SET "completed" = NOT "completed", "updatedAt" = NOW()
      WHERE "id" = ${safeId}
      RETURNING
        "id",
        "title",
        "type",
        "subjectId",
        "date",
        "time",
        "description",
        "priority",
        "completed",
        "isOfficial",
        "icloudUid",
        "icloudObjectUrl",
        "icloudEtag",
        "icloudSyncedAt",
        "icloudSyncError",
        "createdAt",
        "updatedAt"
    `;

    if (rows.length === 0) {
      throw new PublicActionError('Evento no encontrado');
    }

    const syncOutcome = await syncAcademicEventToICloud(rows[0]);
    revalidateCalendar();

    return {
      data: rows[0].completed,
      message: buildSuperAdminSyncMessage(isSuper, syncOutcome, 'upsert'),
    };
  }, 'Error al actualizar el estado');
}

/**
 * Actualizar un evento en una única consulta SQL manteniendo campos opcionales omitidos.
 */
export async function updateEventAction(input: unknown): Promise<ActionResult<AcademicEvent>> {
  return runActionWithMessage(async () => {
    const { isSuper } = await verifyAdminAuth({ key: 'calendar:update', max: 30 });
    const validated = updateEventSchema.parse(input);

    const updated = await handlePrismaNotFound(
      prisma.academicEvent.update({
        where: { id: validated.id },
        data: {
          title: validated.title,
          type: validated.type,
          subjectId: validated.subjectId,
          date: validated.date,
          time: validated.time ?? null,
          description: validated.description ?? null,
          priority: validated.priority,
          ...(validated.isOfficial !== undefined ? { isOfficial: validated.isOfficial } : {}),
          ...(validated.completed !== undefined ? { completed: validated.completed } : {}),
        },
        select: EVENT_ICLOUD_SELECT,
      }),
      'Evento no encontrado'
    );

    const syncOutcome = await syncAcademicEventToICloud(updated);
    revalidateCalendar();

    return {
      data: mapPublicEvent(updated),
      message: buildSuperAdminSyncMessage(isSuper, syncOutcome, 'upsert'),
    };
  }, 'Error al actualizar el evento');
}

/**
 * Mover un evento a otra fecha en una única consulta SQL (Restringido a Administradores).
 */
export async function moveEventDateAction(
  id: string,
  date: string
): Promise<ActionResult<AcademicEvent>> {
  return runActionWithMessage(async () => {
    const { isSuper } = await verifyAdminAuth({ key: 'calendar:move', max: 40 });
    const validated = moveEventDateSchema.parse({ id, date });

    const updated = await handlePrismaNotFound(
      prisma.academicEvent.update({
        where: { id: validated.id },
        data: { date: validated.date },
        select: EVENT_ICLOUD_SELECT,
      }),
      'Evento no encontrado'
    );

    const syncOutcome = await syncAcademicEventToICloud(updated);
    revalidateCalendar();

    return {
      data: mapPublicEvent(updated),
      message: buildSuperAdminSyncMessage(isSuper, syncOutcome, 'upsert'),
    };
  }, 'Error al mover el evento');
}
