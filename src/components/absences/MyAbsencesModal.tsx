'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { createPortal } from 'react-dom';
import { useAuth, useUser } from '@clerk/nextjs';
import Link from 'next/link';
import { Trash2, X, Plus, Loader2 } from 'lucide-react';
import { AbsenceRecord, ModuleAbsenceStats } from '@/types/absence';
import { SUBJECT_MAP } from '@/data/scheduleData';
import { calculateModuleStatsFromRecords } from '@/lib/absenceStats';
import { getMyAbsencesAction, deleteAbsenceAction } from '@/app/actions/absences';
import { toast } from 'sonner';

interface MyAbsencesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAddModal: () => void;
  onAbsenceDeleted?: () => void;
}

export default function MyAbsencesModal({
  isOpen,
  onClose,
  onOpenAddModal,
  onAbsenceDeleted,
}: MyAbsencesModalProps) {
  const { isSignedIn, isLoaded } = useAuth();
  const { user } = useUser();
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [records, setRecords] = useState<AbsenceRecord[]>([]);
  const [stats, setStats] = useState<ModuleAbsenceStats[]>([]);
  const [totalHours, setTotalHours] = useState(0);
  const [justifiedHours, setJustifiedHours] = useState(0);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setMounted(true);
  }, []);

  const loadMyData = async () => {
    if (!isSignedIn) return;
    setLoading(true);
    try {
      const res = await getMyAbsencesAction();
      if (res.success && res.data) {
        setRecords(res.data.records);
        setStats(res.data.stats);
        setTotalHours(res.data.totalHours);
        setJustifiedHours(res.data.justifiedHours);
      }
    } catch (err) {
      console.error('Error cargando faltas personales:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && isSignedIn) {
      loadMyData();
    }
  }, [isOpen, isSignedIn]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !mounted) return null;

  const handleDelete = (id: string, subjectName: string) => {
    if (deletingId) return;
    setDeletingId(id);

    const previous = records;
    const nextRecords = records.filter((r) => r.id !== id);
    setRecords(nextRecords);

    startTransition(async () => {
      try {
        const res = await deleteAbsenceAction(id);
        if (!res.success) {
          setRecords(previous);
          toast.error('Error al eliminar falta', { description: res.error });
          return;
        }

        const nextStats = calculateModuleStatsFromRecords(nextRecords);
        let nextTotal = 0;
        let nextJustified = 0;
        for (const r of nextRecords) {
          nextTotal += r.hours;
          if (r.justified) nextJustified += r.hours;
        }
        setStats(nextStats);
        setTotalHours(Number(nextTotal.toFixed(2)));
        setJustifiedHours(Number(Math.min(nextTotal, nextJustified).toFixed(2)));

        toast.success('Falta eliminada', {
          description: `Se ha retirado la falta de ${subjectName}.`,
        });

        if (onAbsenceDeleted) onAbsenceDeleted();
      } catch {
        setRecords(previous);
        toast.error('Error de conexión al eliminar la falta');
      } finally {
        setDeletingId(null);
      }
    });
  };

  const riskModules = stats.filter((s) => s.status === 'danger');
  const alertModules = stats.filter((s) => s.status === 'warning');

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-my-absences-title"
      className="modal-backdrop-in fixed inset-0 z-[9998] flex items-center justify-center p-3 sm:p-4 bg-[#1a1916]/45 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-panel-in relative w-full max-w-2xl bg-[var(--bg-panel)] border border-[var(--rule-strong)] rounded-[2px] shadow-[0_16px_36px_rgba(26,25,22,0.18)] flex flex-col max-h-[90vh] overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[var(--rule-medium)] flex items-start justify-between gap-3 bg-[var(--bg-inset)] shrink-0">
          <div>
            <h2
              id="modal-my-absences-title"
              className="text-lg font-bold text-[var(--ink-primary)]"
            >
              Mis faltas de asistencia
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              {user
                ? `${user.fullName || user.primaryEmailAddress?.emailAddress} · Seguimiento del 12%`
                : 'Historial privado por alumno en DM2A.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="p-1.5 rounded-[2px] bg-[var(--bg-panel)] border border-[var(--rule-medium)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--rule-strong)] transition-colors shrink-0 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {!isLoaded || loading ? (
          <div className="p-5 space-y-3" aria-busy="true">
            <span className="tech-skeleton h-12 w-full block" />
            <span className="tech-skeleton h-10 w-full block" />
            <span className="tech-skeleton h-10 w-full block" />
          </div>
        ) : !isSignedIn ? (
          <div className="p-6 flex flex-col gap-3">
            <h3 className="text-base font-bold text-[var(--ink-primary)]">
              Inicio de sesión requerido
            </h3>
            <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
              Inicia sesión con tu cuenta de alumno para consultar o borrar tus faltas registradas.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-[2px] text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] bg-[var(--bg-inset)] border border-[var(--rule-medium)] cursor-pointer"
              >
                Cerrar
              </button>
              <Link
                href="/sign-in"
                className="px-4 py-2 rounded-[2px] bg-[var(--sig-active)] hover:bg-[var(--sig-active-hover)] text-[var(--sig-active-ink)] text-xs font-bold transition-colors"
              >
                Iniciar sesión
              </Link>
            </div>
          </div>
        ) : (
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
                    alertModules.length > 0 ? 'text-[var(--sig-warn)]' : 'text-[var(--ink-secondary)]'
                  }`}
                >
                  {alertModules.length}
                </span>
              </div>
              <div className="px-4 py-3">
                <span className="text-xs text-[var(--ink-muted)] block">En riesgo (&gt;80%)</span>
                <span
                  className={`font-mono-tabular text-base font-bold ${
                    riskModules.length > 0 ? 'text-[var(--sig-danger)]' : 'text-[var(--ink-secondary)]'
                  }`}
                >
                  {riskModules.length}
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
        )}
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
