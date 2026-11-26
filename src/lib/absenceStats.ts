import {
  AbsenceRecord,
  ModuleAbsenceStats,
  StudentAbsenceSummary,
} from '@/types/absence';
import { SubjectId, SubjectModule } from '@/types/schedule';
import { SUBJECT_MODULES } from '@/data/scheduleData';

// Límite de faltas numérico exacto (12% del currículo) por módulo
export const MODULE_LIMITS: Record<SubjectId, number> = {
  'sub-multimedia': 23.76,
  'sub-datos': 19.8,
  'sub-interfaces': 19.8,
  'sub-gestion': 19.8,
  'sub-servicios': 7.92,
  'sub-ipe': 8.16,
  'sub-nube': 6.48,
  'sub-digitalizacion': 4.08,
  'sub-sostenibilidad': 4.08,
};

function buildModuleStat(
  mod: SubjectModule,
  totalAbsenceHours: number,
  justifiedHours: number
): ModuleAbsenceStats {
  const unjustifiedHours = Math.max(0, totalAbsenceHours - justifiedHours);
  const maxAllowed = MODULE_LIMITS[mod.id] || 20;
  const remainingHours = Math.max(0, Number((maxAllowed - totalAbsenceHours).toFixed(2)));
  const percentageUsed = Math.min(
    100,
    Number(((totalAbsenceHours / maxAllowed) * 100).toFixed(1))
  );

  let status: 'safe' | 'warning' | 'danger' = 'safe';
  if (percentageUsed >= 80) {
    status = 'danger';
  } else if (percentageUsed >= 50) {
    status = 'warning';
  }

  return {
    subjectId: mod.id,
    name: mod.name,
    shortName: mod.shortName,
    maxAllowedHours: maxAllowed,
    totalAbsenceHours: Number(totalAbsenceHours.toFixed(2)),
    justifiedHours: Number(justifiedHours.toFixed(2)),
    unjustifiedHours: Number(unjustifiedHours.toFixed(2)),
    remainingHours,
    percentageUsed,
    status,
  };
}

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

/**
 * Calcula estadísticas directamente desde filas agregadas por SQL (groupBy).
 */
export function calculateModuleStatsFromGroups(
  groups: { subjectId: string; justified: boolean; _sum: { hours: number | null } }[],
  modules: SubjectModule[] = SUBJECT_MODULES
): ModuleAbsenceStats[] {
  const totals = new Map<string, { total: number; justified: number }>();

  for (const g of groups) {
    const hours = g._sum.hours ?? 0;
    const entry = totals.get(g.subjectId) || { total: 0, justified: 0 };
    entry.total += hours;
    if (g.justified) entry.justified += hours;
    totals.set(g.subjectId, entry);
  }

  return modules.map((mod) => {
    const entry = totals.get(mod.id);
    return buildModuleStat(mod, entry?.total ?? 0, entry?.justified ?? 0);
  });
}

/**
 * Agrupa en memoria las faltas ya leídas por alumno (evita reconsultar la tabla en /admin).
 */
export function computeStudentSummariesFromRecords(
  allRecords: AbsenceRecord[]
): StudentAbsenceSummary[] {
  const studentMap = new Map<string, AbsenceRecord[]>();

  for (const record of allRecords) {
    const normalizedEmail = record.createdByEmail?.trim().toLowerCase();
    const studentKey = normalizedEmail || record.createdBy || 'anonimo';
    const list = studentMap.get(studentKey);
    if (list) {
      list.push(record);
    } else {
      studentMap.set(studentKey, [record]);
    }
  }

  const summaries: StudentAbsenceSummary[] = [];

  for (const [key, studentRecords] of studentMap.entries()) {
    const first = studentRecords[0];
    const stats = calculateModuleStatsFromRecords(studentRecords);
    const totalHours = Number(
      studentRecords.reduce((sum, r) => sum + r.hours, 0).toFixed(2)
    );
    const justifiedHours = Number(
      studentRecords
        .filter((r) => r.justified)
        .reduce((sum, r) => sum + r.hours, 0)
        .toFixed(2)
    );
    const unjustifiedHours = Number((totalHours - justifiedHours).toFixed(2));
    const riskCount = stats.filter((s) => s.status === 'danger').length;
    const alertCount = stats.filter((s) => s.status === 'warning').length;

    summaries.push({
      userId: first.createdBy || key,
      userName: first.createdByName || 'Estudiante',
      userEmail: first.createdByEmail || '',
      totalHours,
      justifiedHours,
      unjustifiedHours,
      riskCount,
      alertCount,
      totalRecords: studentRecords.length,
      stats,
    });
  }

  return summaries.sort((a, b) => b.totalHours - a.totalHours);
}
