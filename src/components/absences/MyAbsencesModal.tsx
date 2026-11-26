'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { createPortal } from 'react-dom';
import { useAuth, useUser } from '@clerk/nextjs';
import Link from 'next/link';
import {
  Calendar,
  Clock,
  Trash2,
  X,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Plus,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import { AbsenceRecord, ModuleAbsenceStats } from '@/types/absence';
import { SUBJECT_MAP } from '@/data/scheduleData';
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

        await loadMyData();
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
      className="modal-backdrop-in fixed inset-0 z-[9998] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-[2px] overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-panel-in relative w-full max-w-2xl bg-[var(--bg-panel)] border border-[var(--rule-strong)] border-t-2 border-t-[var(--sig-active)] rounded-[4px] shadow-2xl flex flex-col max-h-[90vh] overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="px-5 py-4 border-b border-[var(--rule-hairline)] flex items-start justify-between gap-3 bg-[var(--bg-inset)] shrink-0">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[2px] bg-[var(--sig-active-bg)] border border-[rgba(52,211,153,0.4)] text-[var(--sig-active)] font-mono-tabular text-[10.5px] font-semibold uppercase tracking-[0.06em]">
                <Calendar size={11} /> Control Individual
              </span>
              {user && (
                <span className="font-mono-tabular text-[11px] text-[var(--ink-muted)]">
                  {user.fullName || user.primaryEmailAddress?.emailAddress}
                </span>
              )}
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--ink-primary)]">
              Mis Faltas de Asistencia
            </h2>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
              Historial privado y seguimiento del límite del 12% por módulo en DM2A.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="p-1.5 rounded-[3px] bg-[var(--bg-elevated)] border border-[var(--rule-medium)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--rule-strong)] transition-colors shrink-0 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Contenido */}
        {!isLoaded || loading ? (
          <div className="flex flex-col" aria-busy="true">
            <div className="px-5 py-3.5 bg-[var(--bg-inset)] border-b border-[var(--rule-medium)] grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="pl-2.5 border-l-2 border-l-[var(--rule-medium)] flex flex-col gap-1.5 py-0.5">
                  <span className="tech-skeleton h-2.5 w-16 block" />
                  <span className="tech-skeleton h-5 w-12 block" />
                </div>
              ))}
            </div>
            <div className="p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="tech-skeleton h-3.5 w-40 block" />
                <span className="tech-skeleton h-7 w-24 block" />
              </div>
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className="tech-skeleton h-10 w-full block" />
              ))}
            </div>
          </div>
        ) : !isSignedIn ? (
          <div className="p-8 text-center flex flex-col items-center gap-3">
            <div className="p-3 rounded-[4px] bg-[var(--sig-warn-bg)] border border-[rgba(245,158,11,0.35)] text-[var(--sig-warn)]">
              <AlertCircle size={28} />
            </div>
            <h3 className="font-display text-base font-bold text-[var(--ink-primary)]">
              Inicio de sesión requerido
            </h3>
            <p className="text-xs text-[var(--ink-secondary)] max-w-xs leading-relaxed">
              Inicia sesión con tu cuenta de alumno para acceder a tu historial privado de faltas.
            </p>
            <Link
              href="/sign-in"
              className="mt-2 px-5 py-2 rounded-[4px] bg-[var(--sig-active)] hover:bg-[#4adeaa] text-[#05140e] text-xs font-bold transition-colors"
            >
              Iniciar Sesión
            </Link>
          </div>
        ) : (
          <div className="flex flex-col flex-1 overflow-hidden">
            {/* Métricas personales */}
            <div className="px-5 py-3.5 bg-[var(--bg-inset)] border-b border-[var(--rule-medium)] grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
              <div className="pl-2.5 border-l-2 border-l-[var(--sig-active)]">
                <span className="font-mono-tabular text-[10px] uppercase tracking-[0.06em] text-[var(--ink-muted)] block">
                  Tus Faltas
                </span>
                <span className="font-mono-tabular text-base font-bold text-[var(--ink-primary)] inline-flex items-center gap-1.5">
                  <Clock size={14} className="text-[var(--sig-active)]" /> {totalHours}h
                </span>
              </div>
              <div className="pl-2.5 border-l-2 border-l-[var(--sig-ok)]">
                <span className="font-mono-tabular text-[10px] uppercase tracking-[0.06em] text-[var(--ink-muted)] block">
                  Justificadas
                </span>
                <span className="font-mono-tabular text-base font-bold text-[var(--sig-ok)] inline-flex items-center gap-1.5">
                  <CheckCircle2 size={14} /> {justifiedHours}h
                </span>
              </div>
              <div
                className={`pl-2.5 border-l-2 ${
                  alertModules.length > 0 ? 'border-l-[var(--sig-warn)]' : 'border-l-[var(--rule-medium)]'
                }`}
              >
                <span className="font-mono-tabular text-[10px] uppercase tracking-[0.06em] text-[var(--ink-muted)] block">
                  En Aviso (50–80%)
                </span>
                <span
                  className={`font-mono-tabular text-base font-bold inline-flex items-center gap-1.5 ${
                    alertModules.length > 0 ? 'text-[var(--sig-warn)]' : 'text-[var(--ink-secondary)]'
                  }`}
                >
                  <AlertTriangle size={14} /> {alertModules.length}
                </span>
              </div>
              <div
                className={`pl-2.5 border-l-2 ${
                  riskModules.length > 0 ? 'border-l-[var(--sig-danger)]' : 'border-l-[var(--rule-medium)]'
                }`}
              >
                <span className="font-mono-tabular text-[10px] uppercase tracking-[0.06em] text-[var(--ink-muted)] block">
                  En Riesgo (&gt;80%)
                </span>
                <span
                  className={`font-mono-tabular text-base font-bold inline-flex items-center gap-1.5 ${
                    riskModules.length > 0 ? 'text-[var(--sig-danger)]' : 'text-[var(--ink-secondary)]'
                  }`}
                >
                  <ShieldAlert size={14} /> {riskModules.length}
                </span>
              </div>
            </div>

            {/* Listado */}
            <div className="p-5 overflow-y-auto flex-1 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
                  Historial de Ausencias ({records.length})
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAddModal();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] bg-[var(--sig-active)] hover:bg-[#4adeaa] text-[#05140e] text-xs font-bold transition-colors cursor-pointer"
                >
                  <Plus size={13} strokeWidth={2.5} /> Nueva Falta
                </button>
              </div>

              {records.length === 0 ? (
                <div className="py-10 text-center text-[var(--ink-secondary)] text-xs flex flex-col items-center justify-center gap-2 bg-[var(--bg-inset)] rounded-[3px] border border-[var(--rule-hairline)]">
                  <CheckCircle2 size={28} className="text-[var(--sig-active)]" />
                  <span className="font-semibold text-[var(--ink-primary)]">
                    Asistencia 100% limpia
                  </span>
                  <span className="text-[var(--ink-muted)] max-w-xs">
                    No tienes ninguna falta registrada en ningún módulo.
                  </span>
                </div>
              ) : (
                <div className="overflow-x-auto border border-[var(--rule-hairline)] rounded-[3px]">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-[var(--bg-inset)] border-b border-[var(--rule-medium)] font-mono-tabular text-[10.5px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                        <th className="py-2.5 px-3">Fecha</th>
                        <th className="py-2.5 px-3">Módulo</th>
                        <th className="py-2.5 px-3 text-center">Horas</th>
                        <th className="py-2.5 px-3 text-center">Estado</th>
                        <th className="py-2.5 px-3">Motivo</th>
                        <th className="py-2.5 px-3 text-right">Acción</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--rule-hairline)] bg-[var(--bg-elevated)]">
                      {records.map((r) => {
                        const mod = SUBJECT_MAP[r.subjectId];
                        const isDeleting = deletingId === r.id;

                        return (
                          <tr key={r.id} className="hover:bg-[var(--bg-hover)] transition-colors">
                            <td className="py-2.5 px-3 font-mono-tabular text-[var(--ink-secondary)] whitespace-nowrap">
                              {r.date}
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-[var(--ink-primary)]">
                              <span className="font-mono-tabular text-[10.5px] px-1.5 py-0.5 rounded-[2px] bg-[var(--bg-inset)] border border-[var(--rule-medium)] mr-1.5">
                                {mod?.code || 'MOD'}
                              </span>
                              <span>{mod?.shortName || r.subjectId}</span>
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono-tabular font-bold text-[var(--ink-primary)]">
                              {r.hours}h
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span
                                className={`font-mono-tabular text-[10px] font-semibold px-2 py-0.5 rounded-[2px] border ${
                                  r.justified
                                    ? 'bg-[var(--sig-ok-bg)] text-[var(--sig-ok)] border-[rgba(74,222,128,0.35)]'
                                    : 'bg-[var(--sig-warn-bg)] text-[var(--sig-warn)] border-[rgba(245,158,11,0.35)]'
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
                                title="Eliminar mi falta"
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

            {/* Pie */}
            <div className="px-5 py-3 border-t border-[var(--rule-hairline)] flex items-center justify-between bg-[var(--bg-inset)] shrink-0">
              <span className="font-mono-tabular text-[11px] text-[var(--ink-muted)]">
                LÍMITE LEGAL: 12% DEL CURRÍCULO POR MÓDULO
              </span>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-[3px] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--rule-medium)] text-xs font-semibold text-[var(--ink-primary)] transition-colors cursor-pointer"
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
