import {
  AbsenceRecord,
  ModuleAbsenceStats,
  StudentAbsenceSummary,
} from '@/types/absence';
import { SubjectId, SubjectModule } from '@/types/schedule';
import { SUBJECT_MODULES } from '@/data/scheduleData';
import { normalizeEmail, roundHours } from '@/lib/absenceMatching';

// Límite de faltas numérico exacto (12% del currículo) derivado de SUBJECT_MODULES
export const MODULE_LIMITS: Record<SubjectId, number> = SUBJECT_MODULES.reduce(
  (acc, mod) => {
    acc[mod.id] = mod.maxAllowedHours;
    return acc;
  },
  {} as Record<SubjectId, number>
);

export interface StudentAbsenceGroupRow {
  subjectId: string;
  justified: boolean;
  _sum: { hours: number | null };
  userId: string | null;
  userEmail: string | null;
  userName: string | null;
  _count: { _all: number };
}

function buildModuleStat(
  mod: SubjectModule,
  totalAbsenceHours: number,
  justifiedHours: number
): ModuleAbsenceStats {
  const maxAllowed = mod.maxAllowedHours;
  const rawTotal = Math.max(0, totalAbsenceHours);
  const rawJustified = Math.min(rawTotal, Math.max(0, justifiedHours));
  const rawPercentage = (rawTotal / maxAllowed) * 100;
  const isLimitExceeded = rawTotal >= maxAllowed;

  let status: 'safe' | 'warning' | 'danger' = 'safe';
  if (rawPercentage >= 80) {
    status = 'danger';
  } else if (rawPercentage >= 50) {
    status = 'warning';
  }

  const totalRounded = roundHours(rawTotal);
  const justifiedRounded = Math.min(totalRounded, roundHours(rawJustified));
  const unjustifiedRounded = roundHours(Math.max(0, totalRounded - justifiedRounded));
  const remainingHours = Math.max(0, roundHours(maxAllowed - rawTotal));
  let percentageUsed = Math.min(100, Number(rawPercentage.toFixed(1)));
  if (rawPercentage < 80 && percentageUsed >= 80) percentageUsed = 79.9;
  if (rawPercentage < 50 && percentageUsed >= 50) percentageUsed = 49.9;

  return {
    subjectId: mod.id,
    name: mod.name,
    shortName: mod.shortName,
    maxAllowedHours: maxAllowed,
    totalAbsenceHours: totalRounded,
    justifiedHours: justifiedRounded,
    unjustifiedHours: unjustifiedRounded,
    remainingHours,
    percentageUsed,
    isLimitExceeded,
    status,
  };
}

export function statsListToMap(
  statsList: ModuleAbsenceStats[]
): Record<SubjectId, ModuleAbsenceStats> {
  const acc = {} as Record<SubjectId, ModuleAbsenceStats>;
  for (const stat of statsList) {
    acc[stat.subjectId] = stat;
  }
  return acc;
}

export const EMPTY_STATS_LIST: ModuleAbsenceStats[] = SUBJECT_MODULES.map((mod) =>
  buildModuleStat(mod, 0, 0)
);

export const EMPTY_STATS_MAP: Record<SubjectId, ModuleAbsenceStats> =
  statsListToMap(EMPTY_STATS_LIST);

/**
 * Calcula estadísticas por módulo en O(N) en un único recorrido sobre los registros.
 */
export function calculateModuleStatsFromRecords(
  records: AbsenceRecord[],
  modules: SubjectModule[] = SUBJECT_MODULES
): ModuleAbsenceStats[] {
  const totals = new Map<string, { total: number; justified: number }>();

  for (const r of records) {
    const entry = totals.get(r.subjectId) || { total: 0, justified: 0 };
    entry.total += r.hours;
    if (r.justified) entry.justified += r.hours;
    totals.set(r.subjectId, entry);
  }

  return modules.map((mod) => {
    const entry = totals.get(mod.id);
    return buildModuleStat(mod, entry?.total ?? 0, entry?.justified ?? 0);
  });
}

function countModuleRisks(subjectTotals: Map<string, number>): {
  riskCount: number;
  alertCount: number;
} {
  let riskCount = 0;
  let alertCount = 0;

  for (const mod of SUBJECT_MODULES) {
    const rawTotal = Math.max(0, subjectTotals.get(mod.id) ?? 0);
    if (rawTotal === 0) continue;
    const rawPercentage = (rawTotal / mod.maxAllowedHours) * 100;
    if (rawPercentage >= 80) {
      riskCount += 1;
    } else if (rawPercentage >= 50) {
      alertCount += 1;
    }
  }

  return { riskCount, alertCount };
}

/**
 * Construye resúmenes de alumnos a partir de filas agregadas con SQL groupBy.
 */
export function computeStudentSummariesFromGroups(
  groups: StudentAbsenceGroupRow[]
): StudentAbsenceSummary[] {
  const studentMap = new Map<
    string,
    {
      clerkUserId?: string;
      userEmail: string;
      userName: string;
      totalRaw: number;
      justifiedRaw: number;
      totalRecords: number;
      subjectTotals: Map<string, number>;
    }
  >();

  const emailToKey = new Map<string, string>();
  const userIdToKey = new Map<string, string>();

  for (const g of groups) {
    const safeUserId = g.userId?.trim() || undefined;
    const normalizedEmail = normalizeEmail(g.userEmail);
    const hours = g._sum.hours ?? 0;
    const cleanName = g.userName?.trim() || '';

    let canonicalKey: string | undefined;

    if (safeUserId) {
      const byUserIdKey = userIdToKey.get(safeUserId);
      const byEmailKey = normalizedEmail ? emailToKey.get(normalizedEmail) : undefined;
      const emailEntry = byEmailKey ? studentMap.get(byEmailKey) : undefined;

      if (byUserIdKey) {
        canonicalKey = byUserIdKey;
        // Solo consolidamos una entrada previa solo-por-email (sin clerkUserId asignado)
        if (
          byEmailKey &&
          byEmailKey !== byUserIdKey &&
          emailEntry &&
          !emailEntry.clerkUserId
        ) {
          const targetEntry = studentMap.get(byUserIdKey);
          if (targetEntry) {
            targetEntry.totalRaw += emailEntry.totalRaw;
            targetEntry.justifiedRaw += emailEntry.justifiedRaw;
            targetEntry.totalRecords += emailEntry.totalRecords;
            for (const [subId, hrs] of emailEntry.subjectTotals.entries()) {
              targetEntry.subjectTotals.set(
                subId,
                (targetEntry.subjectTotals.get(subId) ?? 0) + hrs
              );
            }
            if (!targetEntry.userEmail && emailEntry.userEmail) {
              targetEntry.userEmail = emailEntry.userEmail;
            }
            if (targetEntry.userName === 'Estudiante' && emailEntry.userName !== 'Estudiante') {
              targetEntry.userName = emailEntry.userName;
            }
            studentMap.delete(byEmailKey);
            if (emailEntry.userEmail) {
              emailToKey.set(emailEntry.userEmail, byUserIdKey);
            }
          }
        }
      } else if (byEmailKey && emailEntry && !emailEntry.clerkUserId) {
        // Solo vinculamos un userId a una entrada solo-por-email (sin clerkUserId previo)
        canonicalKey = byEmailKey;
      } else {
        canonicalKey = safeUserId;
      }
    } else if (normalizedEmail) {
      canonicalKey = emailToKey.get(normalizedEmail) || normalizedEmail;
    } else {
      canonicalKey = 'anonimo';
    }

    let entry = studentMap.get(canonicalKey);
    if (!entry) {
      entry = {
        clerkUserId: safeUserId,
        userEmail: normalizedEmail,
        userName: cleanName || 'Estudiante',
        totalRaw: 0,
        justifiedRaw: 0,
        totalRecords: 0,
        subjectTotals: new Map(),
      };
      studentMap.set(canonicalKey, entry);
    } else {
      if (!entry.clerkUserId && safeUserId) entry.clerkUserId = safeUserId;
      if (!entry.userEmail && normalizedEmail) entry.userEmail = normalizedEmail;
      if (entry.userName === 'Estudiante' && cleanName) entry.userName = cleanName;
    }

    if (safeUserId) userIdToKey.set(safeUserId, canonicalKey);
    if (normalizedEmail && !emailToKey.has(normalizedEmail)) {
      emailToKey.set(normalizedEmail, canonicalKey);
    }

    entry.totalRaw += hours;
    if (g.justified) entry.justifiedRaw += hours;
    entry.totalRecords += g._count._all;
    entry.subjectTotals.set(
      g.subjectId,
      (entry.subjectTotals.get(g.subjectId) ?? 0) + hours
    );
  }

  const summaries: StudentAbsenceSummary[] = [];

  for (const [key, entry] of studentMap.entries()) {
    const totalHours = roundHours(entry.totalRaw);
    const justifiedHours = Math.min(totalHours, roundHours(entry.justifiedRaw));
    const unjustifiedHours = roundHours(Math.max(0, totalHours - justifiedHours));
    const { riskCount, alertCount } = countModuleRisks(entry.subjectTotals);

    summaries.push({
      userId: entry.clerkUserId || key,
      clerkUserId: entry.clerkUserId,
      userName: entry.userName,
      userEmail: entry.userEmail,
      totalHours,
      justifiedHours,
      unjustifiedHours,
      riskCount,
      alertCount,
      totalRecords: entry.totalRecords,
    });
  }

  return summaries.sort((a, b) => b.totalHours - a.totalHours);
}
