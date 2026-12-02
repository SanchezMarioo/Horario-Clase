'use client';

import React, { useMemo } from 'react';
import { ArrowLeft } from 'lucide-react';
import { AbsenceRecord, StudentAbsenceSummary } from '@/types/absence';
import { SubjectId } from '@/types/schedule';
import { calculateModuleStatsFromRecords } from '@/lib/absenceStats';
import {
  buildDistinctStudents,
  computeAbsenceTotals,
  matchesAbsenceOwner,
  normalizeEmail,
  roundHours,
} from '@/lib/absenceMatching';
import AbsenceMetricsCards from './AbsenceMetricsCards';
import ModuleLimitsGrid from './ModuleLimitsGrid';
import StudentSummariesTable from './StudentSummariesTable';
import AddAbsenceForm from './AddAbsenceForm';
import AbsenceHistoryTable from './AbsenceHistoryTable';

interface AdminAbsencesSectionProps {
  records: AbsenceRecord[];
  summaries: StudentAbsenceSummary[];
  selectedStudentKey: string;
  selectedFilter: 'all' | SubjectId;
  deletingIds: Set<string>;
  isPending: boolean;
  userEmail?: string;
  adminUserId?: string;
  onSelectStudent: (studentKey: string) => void;
  onSelectFilter: (filter: 'all' | SubjectId) => void;
  onAddAbsence: (data: {
    subjectId: SubjectId;
    date: string;
    hours: number;
    justified: boolean;
    notes?: string;
    targetUser?: { userId?: string; userName?: string; userEmail?: string };
  }) => Promise<boolean>;
  onDeleteAbsence: (id: string, subjectName: string) => void;
}

export default function AdminAbsencesSection({
  records,
  summaries,
  selectedStudentKey,
  selectedFilter,
  deletingIds,
  isPending,
  userEmail,
  adminUserId,
  onSelectStudent,
  onSelectFilter,
  onAddAbsence,
  onDeleteAbsence,
}: AdminAbsencesSectionProps) {
  const isAllStudents = selectedStudentKey === 'all';
  const normalizedAdminEmail = normalizeEmail(userEmail);

  const { summaryByUserId, summaryByClerkId, summaryByEmail } = useMemo(() => {
    const byUserId = new Map<string, StudentAbsenceSummary>();
    const byClerkId = new Map<string, StudentAbsenceSummary>();
    const byEmail = new Map<string, StudentAbsenceSummary>();

    for (const s of summaries) {
      byUserId.set(s.userId, s);
      if (s.clerkUserId) byClerkId.set(s.clerkUserId, s);
      const email = normalizeEmail(s.userEmail);
      if (email && (!byEmail.has(email) || !s.clerkUserId)) {
        byEmail.set(email, s);
      }
    }

    return {
      summaryByUserId: byUserId,
      summaryByClerkId: byClerkId,
      summaryByEmail: byEmail,
    };
  }, [summaries]);

  const distinctStudents = useMemo(
    () => buildDistinctStudents(summaries, records),
    [summaries, records]
  );

  const selectedStudentSummary = useMemo(() => {
    if (isAllStudents) return undefined;
    const normalizedSelectedKey = selectedStudentKey.trim().toLowerCase();
    const direct =
      summaryByUserId.get(selectedStudentKey) ||
      summaryByClerkId.get(selectedStudentKey);
    if (direct) return direct;

    const byKeyEmail = summaryByEmail.get(normalizedSelectedKey);
    if (byKeyEmail && !byKeyEmail.clerkUserId) return byKeyEmail;

    if (adminUserId && selectedStudentKey === adminUserId && normalizedAdminEmail) {
      const adminByEmail = summaryByEmail.get(normalizedAdminEmail);
      if (adminByEmail && !adminByEmail.clerkUserId) return adminByEmail;
    }

    return undefined;
  }, [
    isAllStudents,
    selectedStudentKey,
    summaryByUserId,
    summaryByClerkId,
    summaryByEmail,
    adminUserId,
    normalizedAdminEmail,
  ]);

  const selectedEmailLower = useMemo(() => {
    return (
      normalizeEmail(selectedStudentSummary?.userEmail) ||
      (adminUserId && selectedStudentKey === adminUserId ? normalizedAdminEmail : '')
    );
  }, [selectedStudentSummary, adminUserId, selectedStudentKey, normalizedAdminEmail]);

  const activeRecords = useMemo(() => {
    if (isAllStudents) return records;
    return records.filter((r) =>
      matchesAbsenceOwner(r, {
        selectedKey: selectedStudentKey,
        clerkUserId: selectedStudentSummary?.clerkUserId,
        email: selectedEmailLower,
      })
    );
  }, [
    isAllStudents,
    records,
    selectedStudentKey,
    selectedStudentSummary,
    selectedEmailLower,
  ]);

  const activeStats = useMemo(
    () => (isAllStudents ? [] : calculateModuleStatsFromRecords(activeRecords)),
    [isAllStudents, activeRecords]
  );

  const metrics = useMemo(() => {
    if (isAllStudents) {
      let totalRaw = 0;
      let justifiedRaw = 0;
      let riskCount = 0;
      let alertCount = 0;
      for (const s of summaries) {
        totalRaw += s.totalHours;
        justifiedRaw += s.justifiedHours;
        if (s.riskCount > 0) riskCount += 1;
        if (s.alertCount > 0) alertCount += 1;
      }
      return {
        totalHours: roundHours(totalRaw),
        justifiedHours: roundHours(justifiedRaw),
        riskCount,
        alertCount,
      };
    }

    const { totalHours, justifiedHours } = computeAbsenceTotals(activeRecords);
    let riskCount = 0;
    let alertCount = 0;
    for (const stat of activeStats) {
      if (stat.status === 'danger') riskCount += 1;
      else if (stat.status === 'warning') alertCount += 1;
    }
    return { totalHours, justifiedHours, riskCount, alertCount };
  }, [isAllStudents, summaries, activeRecords, activeStats]);

  const studentSelectOptions = useMemo(() => {
    const options: { key: string; label: string }[] = [];
    if (adminUserId) {
      options.push({ key: adminUserId, label: 'Mis faltas personales' });
    }
    for (const s of distinctStudents) {
      const isCurrentAdmin =
        (adminUserId && s.userId === adminUserId) ||
        (!s.userId &&
          Boolean(normalizedAdminEmail) &&
          normalizeEmail(s.userEmail) === normalizedAdminEmail);
      if (isCurrentAdmin) continue;

      const sum = summaryByUserId.get(s.key);
      const hoursText = sum ? `${sum.totalHours}h` : '0h';
      options.push({
        key: s.key,
        label: `${s.userName} (${hoursText})`,
      });
    }
    return options;
  }, [adminUserId, distinctStudents, normalizedAdminEmail, summaryByUserId]);

  const selectedStudentTitle = useMemo(() => {
    if (isAllStudents) return 'Resumen general de DM2A';
    if (selectedStudentSummary?.userName) {
      return `Expediente de ${selectedStudentSummary.userName}`;
    }
    if (adminUserId && selectedStudentKey === adminUserId) {
      return 'Mi expediente personal';
    }
    return 'Expediente de Alumno';
  }, [isAllStudents, selectedStudentSummary, adminUserId, selectedStudentKey]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[var(--ink-primary)] m-0">
            {selectedStudentTitle}
          </h2>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5 m-0">
            Seguimiento individual de faltas sobre el límite del 12%.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Seleccionar alumno"
            value={selectedStudentKey}
            onChange={(e) => onSelectStudent(e.target.value)}
            className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[2px] px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)] cursor-pointer"
          >
            <option value="all">Todos los alumnos</option>
            {studentSelectOptions.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>

          {!isAllStudents && (
            <button
              type="button"
              onClick={() => onSelectStudent('all')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[2px] bg-[var(--bg-panel)] hover:bg-[var(--bg-elevated)] border border-[var(--rule-medium)] text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
            >
              <ArrowLeft size={14} /> Volver a todos
            </button>
          )}
        </div>
      </div>

      <AbsenceMetricsCards
        totalHours={metrics.totalHours}
        justifiedHours={metrics.justifiedHours}
        riskCount={metrics.riskCount}
        alertCount={metrics.alertCount}
      />

      {!isAllStudents ? (
        <ModuleLimitsGrid stats={activeStats} />
      ) : (
        <StudentSummariesTable
          summaries={summaries}
          onSelectStudent={onSelectStudent}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <AddAbsenceForm
            onAddAbsence={onAddAbsence}
            isPending={isPending}
            studentsList={distinctStudents}
            currentStudentKey={selectedStudentKey}
          />
        </div>
        <div className="lg:col-span-2">
          <AbsenceHistoryTable
            records={records}
            selectedFilter={selectedFilter}
            onFilterChange={onSelectFilter}
            selectedStudent={selectedStudentKey}
            selectedStudentClerkId={selectedStudentSummary?.clerkUserId}
            selectedStudentEmail={selectedEmailLower || undefined}
            onStudentChange={onSelectStudent}
            studentSelectOptions={studentSelectOptions}
            onDeleteAbsence={onDeleteAbsence}
            deletingIds={deletingIds}
            isPending={isPending}
            showStudentColumn={isAllStudents}
          />
        </div>
      </div>
    </>
  );
}
