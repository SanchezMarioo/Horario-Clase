'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { AcademicEvent, CalendarEventType, EventPriority } from '@/types/calendar';
import { SubjectId } from '@/types/schedule';
import { verifyAdminAuth } from '@/lib/adminAuth';
import {
  calendarDateSchema,
  cuidOrIdSchema,
  sanitizePlainText,
} from '@/lib/validation';

const SUBJECT_ENUM = z.enum([
  'sub-multimedia',
  'sub-datos',
  'sub-interfaces',
  'sub-gestion',
  'sub-servicios',
  'sub-ipe',
  'sub-nube',
  'sub-digitalizacion',
  'sub-sostenibilidad',
  'general',
]);

const createEventSchema = z.object({
  title: z
    .string()
    .min(3, 'El título debe tener al menos 3 caracteres')
    .max(100, 'El título no puede superar 100 caracteres')
    .transform(sanitizePlainText),
  type: z.enum(['exam', 'assignment', 'project', 'reminder'], {
    message: 'Tipo de evento inválido',
  }),
  subjectId: SUBJECT_ENUM,
  date: calendarDateSchema,
  time: z
    .string()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Formato de hora inválido (HH:mm)')
    .optional()
    .or(z.literal('')),
  description: z
    .string()
    .max(500, 'La descripción no puede superar 500 caracteres')
    .optional()
    .transform((val) => (val ? sanitizePlainText(val) : undefined)),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  isOfficial: z.boolean().optional(),
});

const updateEventSchema = createEventSchema.extend({
  id: cuidOrIdSchema,
  completed: z.boolean().optional(),
});

const upcomingLimitSchema = z.number().int().min(1).max(50).catch(5);

export type CalendarActionResponse<T> = {
  success: boolean;
  data?: T;
  error?: string;
};

function mapPublicEvent(e: {
  id: string;
  title: string;
  type: string;
  subjectId: string;
  date: string;
  time: string | null;
  description: string | null;
  priority: string;
  completed: boolean;
  isOfficial: boolean;
  authorName: string | null;
  createdAt: Date;
  updatedAt: Date;
}): AcademicEvent {
  return {
    id: e.id,
    title: e.title,
    type: e.type as CalendarEventType,
    subjectId: e.subjectId as SubjectId | 'general',
    date: e.date,
    time: e.time ?? undefined,
    description: e.description ?? undefined,
    priority: e.priority as EventPriority,
    completed: e.completed,
    isOfficial: e.isOfficial,
    authorName: e.authorName ?? undefined,
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
  };
}

/**
 * Obtener todos los eventos académicos (solo lectura pública, sin exponer PII de autores)
 */
export async function getEventsAction(): Promise<CalendarActionResponse<AcademicEvent[]>> {
  try {
    const events = await prisma.academicEvent.findMany({
      orderBy: [{ date: 'asc' }, { time: 'asc' }],
    });

    return { success: true, data: events.map(mapPublicEvent) };
  } catch (error) {
    console.error('Error fetching calendar events:', error);
    return { success: false, error: 'Error al consultar el calendario' };
  }
}

/**
 * Obtener los próximos eventos pendientes ordenados por fecha (límite acotado)
 */
export async function getUpcomingEventsAction(
  limit = 5
): Promise<CalendarActionResponse<AcademicEvent[]>> {
  try {
    const safeLimit = upcomingLimitSchema.parse(limit);
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;

    const events = await prisma.academicEvent.findMany({
      where: {
        date: { gte: today },
        completed: false,
      },
      orderBy: [{ date: 'asc' }, { time: 'asc' }],
      take: safeLimit,
    });

    return { success: true, data: events.map(mapPublicEvent) };
  } catch (error) {
    console.error('Error fetching upcoming events:', error);
    return { success: false, error: 'Error al consultar próximos eventos' };
  }
}

/**
 * Crear un evento académico (Restringido exclusivamente a Administradores)
 */
export async function createEventAction(
  input: unknown
): Promise<CalendarActionResponse<AcademicEvent>> {
  try {
    const { userId, userEmail, userName } = await verifyAdminAuth();
    const validated = createEventSchema.parse(input);

    const created = await prisma.academicEvent.create({
      data: {
        title: validated.title,
        type: validated.type,
        subjectId: validated.subjectId,
        date: validated.date,
        time: validated.time && validated.time.length > 0 ? validated.time : null,
        description: validated.description ?? null,
        priority: validated.priority,
        completed: false,
        isOfficial: Boolean(validated.isOfficial),
        authorId: userId,
        authorName: userName,
        authorEmail: userEmail,
      },
    });

    revalidatePath('/');
    revalidatePath('/admin');

    return {
      success: true,
      data: mapPublicEvent(created),
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues[0]?.message || 'Datos no válidos' };
    }
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Error al guardar el evento',
    };
  }
}

/**
 * Eliminar un evento (Restringido a Administradores)
 */
export async function deleteEventAction(id: string): Promise<CalendarActionResponse<boolean>> {
  try {
    await verifyAdminAuth();
    const safeId = cuidOrIdSchema.parse(id);

    const event = await prisma.academicEvent.findUnique({ where: { id: safeId } });
    if (!event) {
      return { success: false, error: 'Evento no encontrado' };
    }

    await prisma.academicEvent.delete({ where: { id: safeId } });

    revalidatePath('/');
    revalidatePath('/admin');

    return { success: true, data: true };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues[0]?.message || 'ID inválido' };
    }
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Error al eliminar el evento',
    };
  }
}

/**
 * Alternar estado completado / pendiente de una tarea (Restringido a Administradores)
 */
export async function toggleEventCompleteAction(
  id: string
): Promise<CalendarActionResponse<boolean>> {
  try {
    await verifyAdminAuth();
    const safeId = cuidOrIdSchema.parse(id);

    const event = await prisma.academicEvent.findUnique({ where: { id: safeId } });
    if (!event) {
      return { success: false, error: 'Evento no encontrado' };
    }

    const updated = await prisma.academicEvent.update({
      where: { id: safeId },
      data: { completed: !event.completed },
    });

    revalidatePath('/');
    revalidatePath('/admin');

    return { success: true, data: updated.completed };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues[0]?.message || 'ID inválido' };
    }
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Error al actualizar el estado',
    };
  }
}

/**
 * Actualizar un evento académico (Restringido exclusivamente a Administradores)
 */
export async function updateEventAction(
  input: unknown
): Promise<CalendarActionResponse<AcademicEvent>> {
  try {
    await verifyAdminAuth();
    const validated = updateEventSchema.parse(input);

    const existing = await prisma.academicEvent.findUnique({
      where: { id: validated.id },
    });

    if (!existing) {
      return { success: false, error: 'Evento no encontrado' };
    }

    const updated = await prisma.academicEvent.update({
      where: { id: validated.id },
      data: {
        title: validated.title,
        type: validated.type,
        subjectId: validated.subjectId,
        date: validated.date,
        time: validated.time && validated.time.length > 0 ? validated.time : null,
        description: validated.description ?? null,
        priority: validated.priority,
        isOfficial:
          validated.isOfficial !== undefined ? Boolean(validated.isOfficial) : existing.isOfficial,
        completed:
          validated.completed !== undefined ? Boolean(validated.completed) : existing.completed,
      },
    });

    revalidatePath('/');
    revalidatePath('/admin');

    return {
      success: true,
      data: mapPublicEvent(updated),
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues[0]?.message || 'Datos no válidos' };
    }
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Error al actualizar el evento',
    };
  }
}
