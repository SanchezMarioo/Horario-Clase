'use client';

import React, { useState, useEffect, useMemo, useTransition } from 'react';
import { useAuth, useUser } from '@clerk/nextjs';
import { Trash2, Plus, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { AbsenceRecord, ModuleAbsenceStats } from '@/types/absence';
import { SubjectId } from '@/types/schedule';
import { SUBJECT_MAP } from '@/data/scheduleData';
import { calculateModuleStatsFromRecords } from '@/lib/absenceStats';
import { computeAbsenceTotals } from '@/lib/absenceMatching';
import { deleteAbsenceAction } from '@/app/actions/absences';
import ModalDialog from '@/components/ui/ModalDialog';
import ModalAuthGate from '@/components/auth/ModalAuthGate';

interface MyAbsencesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAddModal: () => void;
  absences: AbsenceRecord[];
  absenceStatsMap: Record<SubjectId, ModuleAbsenceStats>;
  isPersonalLoading: boolean;
  onAbsenceDeleted?: (deletedId: string) => void;
}

export default function MyAbsencesModal({
  isOpen,
  onClose,
  onOpenAddModal,
  absences,
  absenceStatsMap,
  isPersonalLoading,
  onAbsenceDeleted,
}: MyAbsencesModalProps) {
  const { isSignedIn, isLoaded } = useAuth();
  const { user } = useUser();
  const [records, setRecords] = useState<AbsenceRecord[]>(absences);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setRecords(absences);
  }, [absences]);

  const { totalHours, justifiedHours } = useMemo(
    () => computeAbsenceTotals(records),
    [records]
  );

  const { riskCount, alertCount } = useMemo(() => {
    const statsList =
      records === absences
        ? Object.values(absenceStatsMap)
        : calculateModuleStatsFromRecords(records);

    let risk = 0;
    let alert = 0;
    for (const s of statsList) {
      if (s.status === 'danger') risk += 1;
      else if (s.status === 'warning') alert += 1;
    }
    return { riskCount: risk, alertCount: alert };
  }, [records, absences, absenceStatsMap]);

  const handleDelete = (id: string, subjectName: string) => {
    if (deletingId) return;
    setDeletingId(id);

    const previous = records;
    setRecords((prev) => prev.filter((r) => r.id !== id));

    startTransition(async () => {
      try {
        const res = await deleteAbsenceAction(id);
        if (!res.success) {
          setRecords(previous);
          toast.error('Error al eliminar falta', { description: res.error });
          return;
        }

        toast.success('Falta eliminada', {
          description: `Se ha retirado la falta de ${subjectName}.`,
        });

        onAbsenceDeleted?.(id);
      } catch {
        setRecords(previous);
        toast.error('Error de conexión al eliminar la falta');
      } finally {
        setDeletingId(null);
      }
    });
  };

  const subtitle = user
    ? `${user.fullName || user.primaryEmailAddress?.emailAddress} · Seguimiento del 12%`
    : 'Historial privado por alumno en DM2A.';

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      title="Mis faltas de asistencia"
      subtitle={subtitle}
      titleId="modal-my-absences-title"
      maxWidthClass="max-w-2xl"
      zIndexClass="z-[9998]"
    >
      <ModalAuthGate
        isLoaded={isLoaded}
        isLoading={isPersonalLoading}
        isSignedIn={isSignedIn}
        onClose={onClose}
        signInDescription="Inicia sesión con tu cuenta de alumno para consultar o borrar tus faltas registradas."
        loadingSkeleton={
          <div className="p-5 space-y-3" aria-busy="true">
            <span className="tech-skeleton h-12 w-full block" />
            <span className="tech-skeleton h-10 w-full block" />
            <span className="tech-skeleton h-10 w-full block" />
          </div>
        }
      >
        <div className="flex flex-col flex-1 overflow-hidden">
          <div className="bg-[var(--bg-inset)] border-b border-[var(--rule-medium)] grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--rule-hairline)] shrink-0">
            <div className="px-4 py-3">
              <span className="text-xs text-[var(--ink-muted)] block">Tus faltas</span>
              <span className="font-mono-tabular text-base font-bold text-[var(--ink-primary)]">
                {totalHours}h
              </span>
            </div>
            <div className="px-4 py-3">
              <span className="text-xs text-[var(--ink-muted)] block">Justificadas</span>
              <span className="font-mono-tabular text-base font-bold text-[var(--sig-ok)]">
                {justifiedHours}h
              </span>
            </div>
            <div className="px-4 py-3">
              <span className="text-xs text-[var(--ink-muted)] block">En aviso (50–80%)</span>
              <span
                className={`font-mono-tabular text-base font-bold ${
                  alertCount > 0 ? 'text-[var(--sig-warn)]' : 'text-[var(--ink-secondary)]'
                }`}
              >
                {alertCount}
              </span>
            </div>
            <div className="px-4 py-3">
              <span className="text-xs text-[var(--ink-muted)] block">En riesgo (&gt;80%)</span>
              <span
                className={`font-mono-tabular text-base font-bold ${
                  riskCount > 0 ? 'text-[var(--sig-danger)]' : 'text-[var(--ink-secondary)]'
                }`}
              >
                {riskCount}
              </span>
            </div>
          </div>

          <div className="p-5 overflow-y-auto flex-1 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-[var(--ink-secondary)]">
                Historial ({records.length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAddModal();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] bg-[var(--sig-active)] hover:bg-[var(--sig-active-hover)] text-[var(--sig-active-ink)] text-xs font-bold transition-colors cursor-pointer"
              >
                <Plus size={13} strokeWidth={2.5} /> Nueva falta
              </button>
            </div>

            {records.length === 0 ? (
              <p className="py-3 border-y border-[var(--rule-hairline)] text-xs text-[var(--ink-muted)] m-0">
                No tienes ninguna falta registrada en ningún módulo.
              </p>
            ) : (
              <div className="overflow-x-auto border border-[var(--rule-hairline)] rounded-[2px]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[var(--bg-inset)] border-b border-[var(--rule-medium)] font-mono-tabular text-xs text-[var(--ink-muted)]">
                      <th className="py-2.5 px-3 font-medium">Fecha</th>
                      <th className="py-2.5 px-3 font-medium">Módulo</th>
                      <th className="py-2.5 px-3 text-center font-medium">Horas</th>
                      <th className="py-2.5 px-3 text-center font-medium">Estado</th>
                      <th className="py-2.5 px-3 font-medium">Motivo</th>
                      <th className="py-2.5 px-3 text-right font-medium">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--rule-hairline)] bg-[var(--bg-panel)]">
                    {records.map((r) => {
                      const mod = SUBJECT_MAP[r.subjectId];
                      const isDeleting = deletingId === r.id;

                      return (
                        <tr key={r.id} className="hover:bg-[var(--bg-elevated)] transition-colors">
                          <td className="py-2.5 px-3 font-mono-tabular text-[var(--ink-secondary)] whitespace-nowrap">
                            {r.date}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-[var(--ink-primary)]">
                            <span className="font-mono-tabular text-[var(--sig-active)] mr-1.5">
                              {mod?.code || 'MOD'}
                            </span>
                            <span>{mod?.shortName || r.subjectId}</span>
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono-tabular font-bold text-[var(--ink-primary)]">
                            {r.hours}h
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span
                              className={`font-mono-tabular text-[11px] font-semibold ${
                                r.justified ? 'text-[var(--sig-ok)]' : 'text-[var(--sig-warn)]'
                              }`}
                            >
                              {r.justified ? 'Justificada' : 'Injustificada'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-[var(--ink-secondary)] max-w-[160px] truncate">
                            {r.notes || '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleDelete(r.id, mod?.shortName || r.subjectId)}
                              disabled={isPending || isDeleting}
                              title="Eliminar falta"
                              className="p-1.5 rounded-[2px] text-[var(--ink-muted)] hover:text-[var(--sig-danger)] hover:bg-[var(--sig-danger-bg)] transition-colors cursor-pointer disabled:opacity-30"
                            >
                              {isDeleting ? (
                                <Loader2 size={14} className="animate-spin text-[var(--sig-danger)]" />
                              ) : (
                                <Trash2 size={14} />
                              )}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="px-5 py-3 border-t border-[var(--rule-medium)] flex items-center justify-between bg-[var(--bg-inset)] shrink-0">
            <span className="font-mono-tabular text-xs text-[var(--ink-muted)]">
              Límite legal: 12% del currículo por módulo
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-[2px] bg-[var(--bg-panel)] hover:bg-[var(--bg-elevated)] border border-[var(--rule-medium)] text-xs font-semibold text-[var(--ink-primary)] transition-colors cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      </ModalAuthGate>
    </ModalDialog>
  );
}
