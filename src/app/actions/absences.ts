'use server';

import { z } from 'zod';
import { updateTag } from 'next/cache';
import { CACHE_TAGS, getUserAbsenceCacheTags } from '@/lib/cacheTags';
import {
  PublicActionError,
  handlePrismaNotFound,
  runAction,
} from '@/lib/actionErrors';
import {
  buildAbsenceUserWhere,
  createAbsence,
  createAbsencesBatch,
  getStudentSummaries,
} from '@/lib/absencesStore';
import { getScheduleBreakdownForDate } from '@/data/scheduleData';
import { prisma } from '@/lib/prisma';
import {
  getCurrentUserAuth,
  resolveAdminTargetStudent,
} from '@/lib/adminAuth';
import {
  calendarDateSchema,
  cuidOrIdSchema,
  normalizedEmailSchema,
  optionalPlainTextSchema,
  subjectIdSchema,
} from '@/lib/validation';
import { AbsenceRecord, StudentAbsenceSummary } from '@/types/absence';
import type { ActionResult } from '@/types/actions';

const createAbsenceSchema = z.object({
  subjectId: subjectIdSchema,
  date: calendarDateSchema,
  hours: z
    .number()
    .finite()
    .min(0.5, 'Mínimo 0.5 horas')
    .max(8, 'Máximo 8 horas por falta')
    .refine(
      (val) => Math.abs(val * 2 - Math.round(val * 2)) < 1e-9,
      'Las horas deben indicarse en tramos de 0.5h'
    ),
  justified: z.boolean(),
  notes: optionalPlainTextSchema(200, 'El motivo'),
});

const createFullDayAbsenceSchema = z.object({
  date: calendarDateSchema,
  justified: z.boolean(),
  notes: optionalPlainTextSchema(200, 'El motivo'),
});

const targetUserSchema = z
  .object({
    userId: cuidOrIdSchema.optional(),
    userName: optionalPlainTextSchema(100, 'El nombre'),
    userEmail: normalizedEmailSchema.optional(),
  })
  .refine((t) => Boolean(t.userId || t.userEmail), 'Debes indicar un alumno destino válido')
  .optional();

function revalidateAbsenceCaches(userId?: string | null, userEmail?: string | null): void {
  for (const tag of getUserAbsenceCacheTags(userId, userEmail)) {
    updateTag(tag);
  }
  updateTag(CACHE_TAGS.absencesAdmin);
}

/**
 * Server action para registrar una falta.
 */
export async function addAbsenceAction(
  formData: unknown,
  targetUser?: unknown
): Promise<ActionResult<AbsenceRecord>> {
  return runAction(async () => {
    const caller = await getCurrentUserAuth({
      key: 'absences:add',
      max: 30,
    });
    const validatedData = createAbsenceSchema.parse(formData);
    const validatedTarget =
      targetUser !== undefined ? targetUserSchema.parse(targetUser) : undefined;

    const target = await resolveAdminTargetStudent(caller, validatedTarget);

    const record = await createAbsence(
      validatedData,
      target.userId,
      target.userName,
      target.userEmail
    );

    revalidateAbsenceCaches(target.userId, target.userEmail);
    return record;
  }, 'Error al registrar la falta');
}

/**
 * Server action para registrar todas las faltas lectivas de un día entero.
 */
export async function addFullDayAbsencesAction(
  formData: unknown
): Promise<ActionResult<AbsenceRecord[]>> {
  return runAction(async () => {
    const { userId, userName, userEmail } = await getCurrentUserAuth({
      key: 'absences:add-full-day',
      max: 20,
    });
    const validated = createFullDayAbsenceSchema.parse(formData);
    const breakdown = getScheduleBreakdownForDate(validated.date);

    if (breakdown.items.length === 0) {
      throw new PublicActionError(
        'No hay clases programadas en esa fecha (fin de semana).'
      );
    }

    const inputs = breakdown.items.map((item) => ({
      subjectId: item.subjectId,
      date: validated.date,
      hours: item.hours,
      justified: validated.justified,
      notes: validated.notes,
    }));

    const records = await createAbsencesBatch(
      inputs,
      userId,
      userName,
      userEmail || null
    );

    revalidateAbsenceCaches(userId, userEmail || null);
    return records;
  }, 'Error al registrar las faltas del día');
}

/**
 * Server action para eliminar una falta de forma atómica (propietario verificado o administrador).
 */
export async function deleteAbsenceAction(id: string): Promise<ActionResult<boolean>> {
  return runAction(async () => {
    const { userId, userEmail, isAdmin } = await getCurrentUserAuth({
      key: 'absences:delete',
      max: 30,
    });
    const safeId = cuidOrIdSchema.parse(id);

    if (isAdmin) {
      const deleted = await handlePrismaNotFound(
        prisma.absence.delete({
          where: { id: safeId },
          select: { userId: true, userEmail: true },
        }),
        'No se encontró la falta o no tienes permiso.'
      );
      revalidateAbsenceCaches(deleted.userId, deleted.userEmail);
      return true;
    }

    const ownerWhere = buildAbsenceUserWhere(userId, userEmail);
    if (!ownerWhere) {
      throw new PublicActionError('No se encontró la falta o no tienes permiso.');
    }

    const result = await prisma.absence.deleteMany({
      where: {
        id: safeId,
        ...ownerWhere,
      },
    });

    if (result.count === 0) {
      throw new PublicActionError('No se encontró la falta o no tienes permiso.');
    }

    revalidateAbsenceCaches(userId, userEmail);
    return true;
  }, 'Error al eliminar la falta');
}

/**
 * Server action para consultar resúmenes consolidados de alumnos (Solo Admin).
 */
export async function getStudentSummariesAction(): Promise<
  ActionResult<StudentAbsenceSummary[]>
> {
  return runAction(
    () => getStudentSummaries({ key: 'absences:summaries', max: 40 }),
    'Error al consultar resúmenes de alumnos'
  );
}
