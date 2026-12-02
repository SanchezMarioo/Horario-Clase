import { AbsenceRecord, StudentAbsenceSummary } from '@/types/absence';

export interface StudentOption {
  key: string;
  userId?: string;
  userName: string;
  userEmail: string;
}

export function normalizeEmail(email?: string | null): string {
  return email?.trim().toLowerCase() || '';
}

export function roundHours(value: number): number {
  return Number(value.toFixed(2));
}

export function computeAbsenceTotals(
  records: ReadonlyArray<Pick<AbsenceRecord, 'hours' | 'justified'>>
): { totalHours: number; justifiedHours: number; unjustifiedHours: number } {
  let totalRaw = 0;
  let justifiedRaw = 0;

  for (const r of records) {
    totalRaw += r.hours;
    if (r.justified) justifiedRaw += r.hours;
  }

  const totalHours = roundHours(totalRaw);
  const justifiedHours = Math.min(totalHours, roundHours(justifiedRaw));
  const unjustifiedHours = roundHours(Math.max(0, totalHours - justifiedHours));

  return { totalHours, justifiedHours, unjustifiedHours };
}

/**
 * Comprueba si un registro pertenece al alumno seleccionado respetando la regla
 * de vinculación segura (`userId: null` para registros históricos solo-por-email).
 */
export function matchesAbsenceOwner(
  record: Pick<AbsenceRecord, 'createdBy' | 'createdByEmail'>,
  target: {
    selectedKey: string;
    clerkUserId?: string;
    email?: string;
  }
): boolean {
  if (target.selectedKey === 'all') return true;

  const normalizedSelectedKey = target.selectedKey.trim().toLowerCase();
  const targetEmail = normalizeEmail(target.email);
  const recordEmail = normalizeEmail(record.createdByEmail);

  if (record.createdBy) {
    return (
      record.createdBy === target.selectedKey ||
      Boolean(target.clerkUserId && record.createdBy === target.clerkUserId)
    );
  }

  if (!recordEmail) return false;
  return (
    recordEmail === normalizedSelectedKey ||
    Boolean(targetEmail && recordEmail === targetEmail)
  );
}

/**
 * Consolida la lista única de alumnos desde resúmenes SQL y registros recientes en O(S + R).
 */
export function buildDistinctStudents(
  summaries: ReadonlyArray<StudentAbsenceSummary>,
  records: ReadonlyArray<AbsenceRecord>
): StudentOption[] {
  const byKey = new Map<string, StudentOption>();
  const emailToStudent = new Map<string, StudentOption>();

  for (const s of summaries) {
    const normalized = normalizeEmail(s.userEmail);
    const item: StudentOption = {
      key: s.userId,
      userId: s.clerkUserId,
      userName: s.userName,
      userEmail: s.userEmail,
    };
    byKey.set(s.userId, item);
    if (normalized && (!emailToStudent.has(normalized) || !s.clerkUserId)) {
      emailToStudent.set(normalized, item);
    }
  }

  for (const r of records) {
    const normalizedEmail = normalizeEmail(r.createdByEmail);
    if (!r.createdBy && !normalizedEmail) continue;

    const key = r.createdBy || normalizedEmail;
    let existing = byKey.get(key);
    if (!existing && normalizedEmail) {
      const byEmail = emailToStudent.get(normalizedEmail);
      if (byEmail && (!r.createdBy || !byEmail.userId)) {
        existing = byEmail;
      }
    }

    if (!existing) {
      const created: StudentOption = {
        key,
        userId: r.createdBy,
        userName: r.createdByName || 'Estudiante',
        userEmail: r.createdByEmail || '',
      };
      byKey.set(key, created);
      if (normalizedEmail && !emailToStudent.has(normalizedEmail)) {
        emailToStudent.set(normalizedEmail, created);
      }
    } else {
      if (r.createdBy && !existing.userId) {
        existing.userId = r.createdBy;
      }
      if (normalizedEmail && !existing.userEmail) {
        existing.userEmail = r.createdByEmail || normalizedEmail;
      }
    }
  }

  return Array.from(byKey.values()).filter((s) => Boolean(s.userId || s.userEmail));
}
