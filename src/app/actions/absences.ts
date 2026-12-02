'use server';

import { auth, clerkClient } from '@clerk/nextjs/server';
import { z } from 'zod';
import { revalidatePath, updateTag } from 'next/cache';
import { CACHE_TAGS, getUserAbsenceCacheTags } from '@/lib/cacheTags';
import {
  PublicActionError,
  handlePrismaNotFound,
  runAction,
} from '@/lib/actionErrors';
import { checkRateLimit } from '@/lib/rateLimit';
import {
  buildAbsenceUserWhere,
  createAbsence,
  createAbsencesBatch,
  readUserAbsences,
  calculateAbsenceStats,
  getStudentSummaries,
} from '@/lib/absencesStore';
import { getScheduleBreakdownForDate } from '@/data/scheduleData';
import {
  calculateModuleStatsFromRecords,
  EMPTY_STATS_LIST,
  EMPTY_STATS_MAP,
  statsListToMap,
} from '@/lib/absenceStats';
import { prisma } from '@/lib/prisma';
import {
  getCurrentUserAuth,
  getReadOnlyVerifiedEmail,
  getVerifiedPrimaryEmail,
  resolveUserDisplayName,
  verifyAdminAuth,
} from '@/lib/adminAuth';
import {
  calendarDateSchema,
  cuidOrIdSchema,
  optionalPlainTextSchema,
  sanitizeSingleLineText,
} from '@/lib/validation';
import {
  AbsenceRecord,
  ModuleAbsenceStats,
  StudentAbsenceSummary,
} from '@/types/absence';
import { SubjectId } from '@/types/schedule';

const createAbsenceSchema = z.object({
  subjectId: z.enum(
    [
      'sub-multimedia',
      'sub-datos',
      'sub-interfaces',
      'sub-gestion',
      'sub-servicios',
      'sub-ipe',
      'sub-nube',
      'sub-digitalizacion',
      'sub-sostenibilidad',
    ],
    { message: 'Asignatura inválida' }
  ),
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
    userEmail: z
      .string()
      .trim()
      .email('Email de alumno destino inválido')
      .max(150)
      .transform((val) => val.toLowerCase())
      .optional(),
  })
  .refine((t) => Boolean(t.userId || t.userEmail), 'Debes indicar un alumno destino válido')
  .optional();

export type ActionResponse<T> = {
  success: boolean;
  data?: T;
  error?: string;
};

function revalidateAbsenceCaches(userId?: string | null, userEmail?: string | null): void {
  for (const tag of getUserAbsenceCacheTags(userId, userEmail)) {
    updateTag(tag);
  }
  updateTag(CACHE_TAGS.absencesAdmin);
  revalidatePath('/admin');
}

function isClerkNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const maybeErr = error as {
    status?: unknown;
    errors?: Array<{ code?: unknown }>;
  };
  if (maybeErr.status === 404) return true;
  return (
    Array.isArray(maybeErr.errors) &&
    maybeErr.errors.some((item) => item?.code === 'resource_not_found')
  );
}

/**
 * Server action para registrar una falta.
 */
export async function addAbsenceAction(
  formData: unknown,
  targetUser?: unknown
): Promise<ActionResponse<AbsenceRecord>> {
  return runAction(async () => {
    const { userId, userName, userEmail, isAdmin } = await getCurrentUserAuth({
      key: 'absences:add',
      max: 30,
    });
    const validatedData = createAbsenceSchema.parse(formData);
    const validatedTarget =
      targetUser !== undefined ? targetUserSchema.parse(targetUser) : undefined;

    let finalUserId: string | null = userId;
    let finalUserName: string | null = userName;
    let finalUserEmail: string | null = userEmail || null;

    if (validatedTarget && (validatedTarget.userId || validatedTarget.userEmail)) {
      if (!isAdmin) {
        throw new PublicActionError(
          'Acceso denegado: Solo los administradores pueden registrar faltas para otros alumnos.'
        );
      }

      const client = await clerkClient();
      const requestedEmail = validatedTarget.userEmail?.trim().toLowerCase() || '';
      const sanitizedTargetName = validatedTarget.userName
        ? sanitizeSingleLineText(validatedTarget.userName, 100)
        : '';

      if (validatedTarget.userId) {
        let target;
        try {
          target = await client.users.getUser(validatedTarget.userId);
        } catch (error) {
          if (isClerkNotFoundError(error)) {
            throw new PublicActionError('El usuario destino no existe.');
          }
          throw error;
        }

        const verifiedEmails = new Set(
          target.emailAddresses
            .filter((e) => e.verification?.status === 'verified' && Boolean(e.emailAddress))
            .map((e) => e.emailAddress.trim().toLowerCase())
        );

        if (requestedEmail && !verifiedEmails.has(requestedEmail)) {
          throw new PublicActionError(
            'El correo electrónico destino no coincide con un email verificado del alumno.'
          );
        }

        finalUserId = target.id;
        finalUserEmail = requestedEmail || getVerifiedPrimaryEmail(target) || null;
        finalUserName =
          sanitizedTargetName || resolveUserDisplayName(target, 'Estudiante');
      } else if (requestedEmail) {
        const { data: candidates } = await client.users.getUserList({
          emailAddress: [requestedEmail],
          limit: 2,
        });

        const matched = candidates.find((candidate) =>
          candidate.emailAddresses.some(
            (emailObj) =>
              emailObj.emailAddress.trim().toLowerCase() === requestedEmail &&
              emailObj.verification?.status === 'verified'
          )
        );

        if (matched) {
          finalUserId = matched.id;
          finalUserEmail = requestedEmail;
          finalUserName =
            sanitizedTargetName || resolveUserDisplayName(matched, 'Estudiante');
        } else {
          finalUserId = null;
          finalUserEmail = requestedEmail;
          finalUserName = sanitizedTargetName || null;
        }
      }
    }

    const record = await createAbsence(
      validatedData,
      finalUserId,
      finalUserName,
      finalUserEmail
    );

    revalidateAbsenceCaches(finalUserId, finalUserEmail);
    return record;
  }, 'Error al registrar la falta');
}

/**
 * Server action para registrar todas las faltas lectivas de un día entero.
 */
export async function addFullDayAbsencesAction(
  formData: unknown
): Promise<ActionResponse<AbsenceRecord[]>> {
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
export async function deleteAbsenceAction(id: string): Promise<ActionResponse<boolean>> {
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
  ActionResponse<StudentAbsenceSummary[]>
> {
  return runAction(async () => {
    await verifyAdminAuth({ key: 'absences:summaries', max: 40 });
    return getStudentSummaries();
  }, 'Error al consultar resúmenes de alumnos');
}

/**
 * Refresco ligero de estadísticas personales del usuario actual (sin reenviar eventos del calendario).
 */
export async function getMyStatsAction(): Promise<
  ActionResponse<Record<SubjectId, ModuleAbsenceStats>>
> {
  return runAction(async () => {
    const { userId, sessionClaims } = await auth();
    if (!userId) {
      return EMPTY_STATS_MAP;
    }

    checkRateLimit(`absences:stats:${userId}`, 60, 60_000);
    const userEmail = await getReadOnlyVerifiedEmail(
      userId,
      sessionClaims as Record<string, unknown> | undefined
    );
    const statsList = await calculateAbsenceStats(userId, userEmail);
    return statsListToMap(statsList);
  }, 'Error al actualizar estadísticas');
}

/**
 * Server action para obtener las faltas personales del usuario actual.
 */
export async function getMyAbsencesAction(): Promise<
  ActionResponse<{
    records: AbsenceRecord[];
    stats: ModuleAbsenceStats[];
    totalHours: number;
    justifiedHours: number;
    unjustifiedHours: number;
  }>
> {
  return runAction(async () => {
    const { userId, sessionClaims } = await auth();
    if (!userId) {
      return {
        records: [],
        stats: EMPTY_STATS_LIST,
        totalHours: 0,
        justifiedHours: 0,
        unjustifiedHours: 0,
      };
    }

    checkRateLimit(`absences:my:${userId}`, 60, 60_000);

    const userEmail = await getReadOnlyVerifiedEmail(
      userId,
      sessionClaims as Record<string, unknown> | undefined
    );
    const records = await readUserAbsences(userId, userEmail ?? undefined);
    const stats = calculateModuleStatsFromRecords(records);

    let totalRaw = 0;
    let justifiedRaw = 0;
    for (const r of records) {
      totalRaw += r.hours;
      if (r.justified) justifiedRaw += r.hours;
    }

    const totalHours = Number(totalRaw.toFixed(2));
    const justifiedHours = Math.min(totalHours, Number(justifiedRaw.toFixed(2)));
    const unjustifiedHours = Number(Math.max(0, totalHours - justifiedHours).toFixed(2));

    return {
      records,
      stats,
      totalHours,
      justifiedHours,
      unjustifiedHours,
    };
  }, 'Error al consultar faltas personales');
}
