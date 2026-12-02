import 'server-only';
import { unstable_cache } from 'next/cache';
import { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { CACHE_TAGS, getUserAbsenceCacheTags } from './cacheTags';
import { PublicActionError } from './actionErrors';
import { verifyAdminAuth } from './adminAuth';
import {
  AbsenceRecord,
  CreateAbsenceInput,
  ModuleAbsenceStats,
  StudentAbsenceSummary,
} from '@/types/absence';
import { SubjectId } from '@/types/schedule';
import {
  calculateModuleStatsFromGroups,
  computeStudentSummariesFromGroups,
  EMPTY_STATS_LIST,
  MODULE_LIMITS,
} from './absenceStats';

export { MODULE_LIMITS };

export const MAX_ABSENCES_PER_STUDENT = 300;
const MAX_ABSENCES_QUERY_LIMIT = 500;

export function buildAbsenceUserWhere(
  userId?: string | null,
  userEmail?: string | null
): Prisma.AbsenceWhereInput | null {
  const safeUserId = userId?.trim() || '';
  const normalizedEmail = userEmail?.trim().toLowerCase() || '';

  if (safeUserId && normalizedEmail) {
    return {
      OR: [
        { userId: safeUserId },
        {
          AND: [
            { userId: null },
            { userEmail: { equals: normalizedEmail, mode: 'insensitive' } },
          ],
        },
      ],
    };
  }
  if (safeUserId) {
    return { userId: safeUserId };
  }
  if (normalizedEmail) {
    return { userEmail: { equals: normalizedEmail, mode: 'insensitive' } };
  }
  return null;
}

const ABSENCE_SELECT = {
  id: true,
  subjectId: true,
  date: true,
  hours: true,
  justified: true,
  notes: true,
  createdAt: true,
  userId: true,
  userName: true,
  userEmail: true,
} as const;

type SelectedAbsenceRow = Prisma.AbsenceGetPayload<{ select: typeof ABSENCE_SELECT }>;

function mapAbsenceRow(a: SelectedAbsenceRow): AbsenceRecord {
  return {
    id: a.id,
    subjectId: a.subjectId as SubjectId,
    date: a.date,
    hours: a.hours,
    justified: a.justified,
    notes: a.notes ?? undefined,
    createdAt: a.createdAt.toISOString(),
    createdBy: a.userId ?? undefined,
    createdByName: a.userName ?? undefined,
    createdByEmail: a.userEmail ?? undefined,
  };
}

function clampQueryLimit(limit: number): number {
  if (!Number.isFinite(limit)) return MAX_ABSENCES_QUERY_LIMIT;
  return Math.min(Math.max(Math.trunc(limit), 1), MAX_ABSENCES_QUERY_LIMIT);
}

/**
 * Lectura estricta por usuario (fail-closed): devuelve [] si ambos identificadores están vacíos.
 * Particionada en caché por etiquetas individuales de usuario para evitar invalidaciones cruzadas.
 */
export async function readUserAbsences(
  userId?: string | null,
  userEmail?: string | null,
  limit = MAX_ABSENCES_QUERY_LIMIT
): Promise<AbsenceRecord[]> {
  const safeUserId = userId?.trim() || '';
  const normalizedEmail = userEmail?.trim().toLowerCase() || '';
  const where = buildAbsenceUserWhere(safeUserId, normalizedEmail);

  if (!where) {
    return [];
  }

  const safeLimit = clampQueryLimit(limit);
  const tags = getUserAbsenceCacheTags(safeUserId, normalizedEmail);

  const cachedFn = unstable_cache(
    async (uid: string, email: string, maxRows: number): Promise<AbsenceRecord[]> => {
      const queryWhere = buildAbsenceUserWhere(uid, email);
      if (!queryWhere) return [];
      const absences = await prisma.absence.findMany({
        where: queryWhere,
        orderBy: [{ createdAt: 'desc' }, { date: 'desc' }],
        take: maxRows,
        select: ABSENCE_SELECT,
      });
      return absences.map(mapAbsenceRow);
    },
    ['absences-user-list-v2', safeUserId, normalizedEmail, String(safeLimit)],
    {
      revalidate: 300,
      tags,
    }
  );

  return cachedFn(safeUserId, normalizedEmail, safeLimit);
}

const readAllAbsencesForAdminCached = unstable_cache(
  async (maxRows: number): Promise<AbsenceRecord[]> => {
    const absences = await prisma.absence.findMany({
      orderBy: [{ createdAt: 'desc' }, { date: 'desc' }],
      take: maxRows,
      select: ABSENCE_SELECT,
    });
    return absences.map(mapAbsenceRow);
  },
  ['absences-admin-list-v2'],
  {
    revalidate: 300,
    tags: [CACHE_TAGS.absencesAdmin],
  }
);

/**
 * Lectura global acotada exclusivamente para el panel de administración.
 */
export async function readAllAbsencesForAdmin(
  limit = MAX_ABSENCES_QUERY_LIMIT
): Promise<AbsenceRecord[]> {
  await verifyAdminAuth();
  const safeLimit = clampQueryLimit(limit);
  return readAllAbsencesForAdminCached(safeLimit);
}

export async function createAbsence(
  input: CreateAbsenceInput,
  userId?: string | null,
  userName?: string | null,
  userEmail?: string | null
): Promise<AbsenceRecord> {
  const safeUserId = userId?.trim() || null;
  const safeUserName = userName?.trim() || null;
  const safeUserEmail = userEmail?.trim().toLowerCase() || null;
  const ownerWhere = buildAbsenceUserWhere(safeUserId, safeUserEmail);

  if (!ownerWhere) {
    throw new PublicActionError('No se pudo identificar al alumno para registrar la falta.');
  }

  const created = await prisma.$transaction(async (tx) => {
    const existingCount = await tx.absence.count({ where: ownerWhere });
    if (existingCount >= MAX_ABSENCES_PER_STUDENT) {
      throw new PublicActionError(
        `Se ha alcanzado el límite máximo de ${MAX_ABSENCES_PER_STUDENT} faltas registradas por alumno.`
      );
    }

    return tx.absence.create({
      data: {
        subjectId: input.subjectId,
        date: input.date,
        hours: input.hours,
        justified: input.justified,
        notes: input.notes,
        userId: safeUserId,
        userName: safeUserName,
        userEmail: safeUserEmail,
      },
      select: ABSENCE_SELECT,
    });
  });

  return mapAbsenceRow(created);
}

/**
 * Registra varias faltas de un mismo alumno de forma atómica (ej. día entero).
 */
export async function createAbsencesBatch(
  inputs: CreateAbsenceInput[],
  userId?: string | null,
  userName?: string | null,
  userEmail?: string | null
): Promise<AbsenceRecord[]> {
  if (inputs.length === 0) return [];

  const safeUserId = userId?.trim() || null;
  const safeUserName = userName?.trim() || null;
  const safeUserEmail = userEmail?.trim().toLowerCase() || null;
  const ownerWhere = buildAbsenceUserWhere(safeUserId, safeUserEmail);

  if (!ownerWhere) {
    throw new PublicActionError('No se pudo identificar al alumno para registrar las faltas.');
  }

  const createdRows = await prisma.$transaction(async (tx) => {
    const existingCount = await tx.absence.count({ where: ownerWhere });
    if (existingCount + inputs.length > MAX_ABSENCES_PER_STUDENT) {
      throw new PublicActionError(
        `Se superaría el límite máximo de ${MAX_ABSENCES_PER_STUDENT} faltas registradas por alumno.`
      );
    }

    const results: SelectedAbsenceRow[] = [];
    for (const input of inputs) {
      const row = await tx.absence.create({
        data: {
          subjectId: input.subjectId,
          date: input.date,
          hours: input.hours,
          justified: input.justified,
          notes: input.notes,
          userId: safeUserId,
          userName: safeUserName,
          userEmail: safeUserEmail,
        },
        select: ABSENCE_SELECT,
      });
      results.push(row);
    }
    return results;
  });

  return createdRows.map(mapAbsenceRow);
}

/**
 * Agrega estadísticas del 12% en SQL (groupBy) solo para el usuario indicado (fail-closed).
 */
export async function calculateAbsenceStats(
  userId?: string | null,
  userEmail?: string | null
): Promise<ModuleAbsenceStats[]> {
  const safeUserId = userId?.trim() || '';
  const normalizedEmail = userEmail?.trim().toLowerCase() || '';
  const where = buildAbsenceUserWhere(safeUserId, normalizedEmail);

  if (!where) {
    return EMPTY_STATS_LIST;
  }

  const tags = getUserAbsenceCacheTags(safeUserId, normalizedEmail);

  const cachedFn = unstable_cache(
    async (uid: string, email: string): Promise<ModuleAbsenceStats[]> => {
      const queryWhere = buildAbsenceUserWhere(uid, email);
      if (!queryWhere) return EMPTY_STATS_LIST;
      const groups = await prisma.absence.groupBy({
        by: ['subjectId', 'justified'],
        where: queryWhere,
        _sum: { hours: true },
      });
      return calculateModuleStatsFromGroups(groups);
    },
    ['absences-user-stats-v2', safeUserId, normalizedEmail],
    {
      revalidate: 300,
      tags,
    }
  );

  return cachedFn(safeUserId, normalizedEmail);
}

const getStudentSummariesCached = unstable_cache(
  async (): Promise<StudentAbsenceSummary[]> => {
    const groups = await prisma.absence.groupBy({
      by: ['userId', 'userEmail', 'userName', 'subjectId', 'justified'],
      _sum: { hours: true },
      _count: { _all: true },
      orderBy: [{ userEmail: 'asc' }, { userId: 'asc' }],
      take: 2000,
    });

    return computeStudentSummariesFromGroups(groups);
  },
  ['absences-student-summaries-v2'],
  {
    revalidate: 300,
    tags: [CACHE_TAGS.absencesAdmin],
  }
);

export async function getStudentSummaries(): Promise<StudentAbsenceSummary[]> {
  await verifyAdminAuth();
  return getStudentSummariesCached();
}
