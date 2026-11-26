import { unstable_cache } from 'next/cache';
import { prisma } from './prisma';
import { CACHE_TAGS } from './cacheTags';
import {
  AbsenceRecord,
  CreateAbsenceInput,
  ModuleAbsenceStats,
  StudentAbsenceSummary,
} from '@/types/absence';
import { SubjectId } from '@/types/schedule';
import {
  calculateModuleStatsFromGroups,
  computeStudentSummariesFromRecords,
  MODULE_LIMITS,
} from './absenceStats';

export { MODULE_LIMITS };

function buildAbsenceUserWhere(userId?: string | null, userEmail?: string | null) {
  const normalizedEmail = userEmail?.trim().toLowerCase();
  if (userId && normalizedEmail) {
    return { OR: [{ userId }, { userEmail: normalizedEmail }] };
  }
  if (userId) return { userId };
  if (normalizedEmail) return { userEmail: normalizedEmail };
  return undefined;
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

const readAbsencesCached = unstable_cache(
  async (userIdKey: string, userEmailKey: string): Promise<AbsenceRecord[]> => {
    const where = buildAbsenceUserWhere(
      userIdKey || undefined,
      userEmailKey || undefined
    );

    const absences = await prisma.absence.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { date: 'desc' }],
      select: ABSENCE_SELECT,
    });

    return absences.map((a) => ({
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
    }));
  },
  ['absences-list-v1'],
  {
    revalidate: 300,
    tags: [CACHE_TAGS.absences],
  }
);

export async function readAbsences(
  userId?: string,
  userEmail?: string
): Promise<AbsenceRecord[]> {
  try {
    return await readAbsencesCached(userId ?? '', userEmail?.trim().toLowerCase() ?? '');
  } catch (error) {
    console.error('Error querying absences from database:', error);
    return [];
  }
}

export async function createAbsence(
  input: CreateAbsenceInput,
  userId?: string,
  userName?: string,
  userEmail?: string
): Promise<AbsenceRecord> {
  const created = await prisma.absence.create({
    data: {
      subjectId: input.subjectId,
      date: input.date,
      hours: input.hours,
      justified: input.justified,
      notes: input.notes,
      userId,
      userName,
      userEmail,
    },
    select: ABSENCE_SELECT,
  });

  return {
    id: created.id,
    subjectId: created.subjectId as SubjectId,
    date: created.date,
    hours: created.hours,
    justified: created.justified,
    notes: created.notes ?? undefined,
    createdAt: created.createdAt.toISOString(),
    createdBy: created.userId ?? undefined,
    createdByName: created.userName ?? undefined,
    createdByEmail: created.userEmail ?? undefined,
  };
}

export async function deleteAbsenceById(id: string): Promise<boolean> {
  try {
    await prisma.absence.delete({
      where: { id },
    });
    return true;
  } catch (error) {
    console.error('Error deleting absence:', error);
    return false;
  }
}

const calculateAbsenceStatsCached = unstable_cache(
  async (
    userIdKey: string,
    allUsers: boolean,
    userEmailKey: string
  ): Promise<ModuleAbsenceStats[]> => {
    const where = allUsers
      ? undefined
      : buildAbsenceUserWhere(userIdKey || undefined, userEmailKey || undefined);

    const groups = await prisma.absence.groupBy({
      by: ['subjectId', 'justified'],
      where,
      _sum: { hours: true },
    });

    return calculateModuleStatsFromGroups(groups);
  },
  ['absences-stats-v1'],
  {
    revalidate: 300,
    tags: [CACHE_TAGS.absences],
  }
);

/**
 * Agrega en SQL (groupBy) + caché compartida en memoria, invalidada al instante con updateTag.
 */
export async function calculateAbsenceStats(
  userId?: string | null,
  allUsers = false,
  userEmail?: string | null
): Promise<ModuleAbsenceStats[]> {
  if (!allUsers && !userId && !userEmail) {
    return calculateModuleStatsFromGroups([]);
  }

  try {
    return await calculateAbsenceStatsCached(
      userId ?? '',
      allUsers,
      userEmail?.trim().toLowerCase() ?? ''
    );
  } catch (error) {
    console.error('Error grouping absence stats:', error);
    return calculateModuleStatsFromGroups([]);
  }
}

export async function getStudentSummaries(): Promise<StudentAbsenceSummary[]> {
  try {
    const allRecords = await readAbsences();
    return computeStudentSummariesFromRecords(allRecords);
  } catch (error) {
    console.error('Error computing student summaries:', error);
    return [];
  }
}
