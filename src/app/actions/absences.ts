'use server';

import { auth } from '@clerk/nextjs/server';
import { z } from 'zod';
import { revalidatePath, updateTag } from 'next/cache';
import { CACHE_TAGS } from '@/lib/cacheTags';
import {
  createAbsence,
  deleteAbsenceById,
  readAbsences,
  calculateAbsenceStats,
  getStudentSummaries,
} from '@/lib/absencesStore';
import { calculateModuleStatsFromRecords } from '@/lib/absenceStats';
import { prisma } from '@/lib/prisma';
import {
  getCachedCurrentUser,
  getCurrentUserAuth,
  getVerifiedPrimaryEmail,
  isUserAdmin,
  verifyAdminAuth,
} from '@/lib/adminAuth';
import {
  calendarDateSchema,
  cuidOrIdSchema,
  sanitizePlainText,
} from '@/lib/validation';
import {
  AbsenceRecord,
  ModuleAbsenceStats,
  StudentAbsenceSummary,
} from '@/types/absence';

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
  hours: z.number().finite().min(0.5, 'Mínimo 0.5 horas').max(8, 'Máximo 8 horas por falta'),
  justified: z.boolean(),
  notes: z
    .string()
    .max(200, 'El motivo no puede exceder 200 caracteres')
    .optional()
    .transform((val) => (val ? sanitizePlainText(val) : undefined)),
});

const targetUserSchema = z
  .object({
    userId: z.string().trim().min(1).max(128).optional(),
    userName: z
      .string()
      .max(100)
      .optional()
      .transform((val) => (val ? sanitizePlainText(val) : undefined)),
    userEmail: z
      .string()
      .trim()
      .email('Email de alumno destino inválido')
      .max(150)
      .transform((val) => val.toLowerCase())
      .optional(),
  })
  .optional();

export type ActionResponse<T> = {
  success: boolean;
  data?: T;
  error?: string;
};

/**
 * Server action para registrar una falta.
 */
export async function addAbsenceAction(
  formData: unknown,
  targetUser?: unknown
): Promise<ActionResponse<AbsenceRecord>> {
  try {
    const { userId, userName, userEmail, isAdmin } = await getCurrentUserAuth();
    const validatedData = createAbsenceSchema.parse(formData);
    const validatedTarget = targetUser !== undefined ? targetUserSchema.parse(targetUser) : undefined;

    let finalUserId = userId;
    let finalUserName = userName;
    let finalUserEmail = userEmail;

    if (isAdmin && validatedTarget && (validatedTarget.userId || validatedTarget.userEmail)) {
      finalUserId = validatedTarget.userId || userId;
      finalUserName = validatedTarget.userName || userName;
      finalUserEmail = validatedTarget.userEmail || userEmail;
    }

    const record = await createAbsence(
      validatedData,
      finalUserId,
      finalUserName,
      finalUserEmail || undefined
    );

    updateTag(CACHE_TAGS.absences);
    revalidatePath('/admin');
    revalidatePath('/');

    return { success: true, data: record };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues[0]?.message || 'Datos inválidos' };
    }
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Error desconocido al registrar la falta',
    };
  }
}

/**
 * Server action para eliminar una falta (propietario verificado o administrador).
 */
export async function deleteAbsenceAction(id: string): Promise<ActionResponse<boolean>> {
  try {
    const { userId, userEmail } = await getCurrentUserAuth();
    const safeId = cuidOrIdSchema.parse(id);
    const isAdmin = userEmail ? await isUserAdmin(userEmail) : false;

    if (!isAdmin) {
      const existing = await prisma.absence.findUnique({ where: { id: safeId } });
      if (!existing) {
        return { success: false, error: 'Falta no encontrada' };
      }
      const matchesUser =
        existing.userId === userId ||
        Boolean(userEmail && existing.userEmail?.toLowerCase() === userEmail);
      if (!matchesUser) {
        return {
          success: false,
          error: 'Solo puedes eliminar las faltas que hayas registrado tú o un administrador.',
        };
      }
    }

    const deleted = await deleteAbsenceById(safeId);
    if (!deleted) {
      return { success: false, error: 'Falta no encontrada' };
    }

    updateTag(CACHE_TAGS.absences);
    revalidatePath('/admin');
    revalidatePath('/');

    return { success: true, data: true };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues[0]?.message || 'ID inválido' };
    }
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Error al eliminar la falta',
    };
  }
}

/**
 * Server action para obtener datos del panel de administración organizados por alumno.
 */
export async function getAdminDataAction(
  targetUserId?: string | null
): Promise<
  ActionResponse<{
    records: AbsenceRecord[];
    stats: ModuleAbsenceStats[];
    summaries: StudentAbsenceSummary[];
    selectedUserId: string | null;
  }>
> {
  try {
    const { userId: adminUserId } = await verifyAdminAuth();
    const summaries = await getStudentSummaries();

    let selectedUserId: string | null = targetUserId ?? null;
    let records: AbsenceRecord[] = [];
    let stats: ModuleAbsenceStats[] = [];

    if (!selectedUserId || selectedUserId === 'all') {
      records = await readAbsences();
      stats = await calculateAbsenceStats(adminUserId);
    } else {
      const safeTargetId = cuidOrIdSchema.parse(selectedUserId);
      records = await readAbsences(safeTargetId);
      stats = await calculateAbsenceStats(safeTargetId);
      selectedUserId = safeTargetId;
    }

    return {
      success: true,
      data: {
        records,
        stats,
        summaries,
        selectedUserId,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Error al cargar los datos del panel',
    };
  }
}

/**
 * Server action para consultar los resúmenes consolidados de todos los alumnos (Solo Admin)
 */
export async function getStudentSummariesAction(): Promise<
  ActionResponse<StudentAbsenceSummary[]>
> {
  try {
    await verifyAdminAuth();
    const summaries = await getStudentSummaries();
    return { success: true, data: summaries };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Error al consultar resúmenes de alumnos',
    };
  }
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
  try {
    const { userId } = await auth();
    if (!userId) {
      return {
        success: true,
        data: {
          records: [],
          stats: await calculateAbsenceStats(null),
          totalHours: 0,
          justifiedHours: 0,
          unjustifiedHours: 0,
        },
      };
    }

    const user = await getCachedCurrentUser();
    const userEmail = getVerifiedPrimaryEmail(user);
    const records = await readAbsences(userId, userEmail ?? undefined);
    // Calcular stats en memoria desde los registros ya obtenidos (evita 2ª consulta SQL)
    const stats = calculateModuleStatsFromRecords(records);
    const totalHours = Number(records.reduce((sum, r) => sum + r.hours, 0).toFixed(2));
    const justifiedHours = Number(
      records
        .filter((r) => r.justified)
        .reduce((sum, r) => sum + r.hours, 0)
        .toFixed(2)
    );
    const unjustifiedHours = Number((totalHours - justifiedHours).toFixed(2));

    return {
      success: true,
      data: {
        records,
        stats,
        totalHours,
        justifiedHours,
        unjustifiedHours,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Error al consultar faltas personales',
    };
  }
}

/**
 * Server action para obtener estadísticas individuales del usuario actual (Límite 12% personal).
 */
export async function getPublicStatsAction(): Promise<ActionResponse<ModuleAbsenceStats[]>> {
  try {
    const { userId } = await auth();
    if (!userId) {
      const stats = await calculateAbsenceStats(null);
      return { success: true, data: stats };
    }

    const user = await getCachedCurrentUser();
    const userEmail = getVerifiedPrimaryEmail(user);
    const stats = await calculateAbsenceStats(userId, false, userEmail);
    return { success: true, data: stats };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Error al consultar estadísticas',
    };
  }
}
