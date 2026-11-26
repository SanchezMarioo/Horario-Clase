'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '@clerk/nextjs';
import Link from 'next/link';
import {
  X,
  AlertTriangle,
  Calendar,
  Clock,
  Plus,
  Loader2,
  AlertCircle,
  FileText,
  Check,
} from 'lucide-react';
import { toast } from 'sonner';
import { SubjectId } from '@/types/schedule';
import { SUBJECT_MODULES, SUBJECT_MAP } from '@/data/scheduleData';
import { addAbsenceAction } from '@/app/actions/absences';

interface AddAbsenceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAbsenceAdded?: () => void;
  defaultSubjectId?: SubjectId;
}

export default function AddAbsenceModal({
  isOpen,
  onClose,
  onAbsenceAdded,
  defaultSubjectId,
}: AddAbsenceModalProps) {
  const { isSignedIn, isLoaded } = useAuth();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const getTodayStr = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const [subjectId, setSubjectId] = useState<SubjectId>(
    defaultSubjectId || 'sub-multimedia'
  );
  const [date, setDate] = useState<string>(getTodayStr());
  const [hours, setHours] = useState<number>(1);
  const [justified, setJustified] = useState<boolean>(false);
  const [notes, setNotes] = useState<string>('');
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !mounted) return null;

  const currentMod = SUBJECT_MAP[subjectId];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    startTransition(async () => {
      try {
        const res = await addAbsenceAction({
          subjectId,
          date,
          hours: Number(hours),
          justified,
          notes: notes.trim() ? notes.trim() : undefined,
        });

        if (!res.success) {
          toast.error('Error al registrar la falta', {
            description: res.error || 'Verifica los datos e inténtalo de nuevo.',
          });
          return;
        }

        toast.success('Falta registrada', {
          description: `Se han anotado ${hours}h en ${currentMod?.name || 'la asignatura'}.`,
        });

        setNotes('');
        setHours(1);
        if (onAbsenceAdded) onAbsenceAdded();
        onClose();
      } catch (err) {
        toast.error('Error al comunicarse con el servidor', {
          description: err instanceof Error ? err.message : 'Error inesperado.',
        });
      }
    });
  };

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-[2px] overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="relative w-full max-w-lg bg-[var(--bg-panel)] border border-[var(--rule-strong)] border-t-2 border-t-[var(--sig-active)] rounded-[4px] shadow-2xl flex flex-col max-h-[90vh] overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="px-5 py-4 border-b border-[var(--rule-hairline)] flex items-start justify-between gap-3 bg-[var(--bg-inset)] shrink-0">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[2px] bg-[var(--sig-warn-bg)] border border-[rgba(245,158,11,0.35)] text-[var(--sig-warn)] font-mono-tabular text-[10.5px] font-semibold uppercase tracking-[0.06em] mb-1.5">
              <AlertTriangle size={11} /> Registro DM2A
            </span>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--ink-primary)]">
              Registrar Falta de Asistencia
            </h2>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
              Registro personal y privado sobre tu límite del 12% por módulo.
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
        {!isLoaded ? (
          <div className="p-5 space-y-4" aria-busy="true">
            <span className="tech-skeleton h-9 w-full block" />
            <div className="grid grid-cols-2 gap-3">
              <span className="tech-skeleton h-9 w-full block" />
              <span className="tech-skeleton h-9 w-full block" />
            </div>
            <span className="tech-skeleton h-9 w-full block" />
            <span className="tech-skeleton h-14 w-full block" />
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
              Inicia sesión con tu cuenta para registrar y llevar el control de tus faltas personales.
            </p>
            <Link
              href="/sign-in"
              className="mt-2 px-5 py-2 rounded-[4px] bg-[var(--sig-active)] hover:bg-[#4adeaa] text-[#05140e] text-xs font-bold transition-colors"
            >
              Iniciar Sesión
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              {/* Asignatura */}
              <div>
                <label className="font-mono-tabular text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink-muted)] block mb-1.5">
                  Módulo / Asignatura
                </label>
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value as SubjectId)}
                  className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[3px] px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)]"
                >
                  {SUBJECT_MODULES.map((mod) => (
                    <option key={mod.id} value={mod.id}>
                      [{mod.code}] {mod.name} (Límite 12%: {mod.maxAbsenceHours})
                    </option>
                  ))}
                </select>

                {currentMod && (
                  <div className="mt-2 px-3 py-2 rounded-[2px] bg-[var(--bg-inset)] border border-[var(--rule-hairline)] flex items-center justify-between font-mono-tabular text-[11px] text-[var(--ink-secondary)]">
                    <span>
                      Carga: <strong className="text-[var(--ink-primary)]">{currentMod.weeklyHours}</strong>
                    </span>
                    <span>
                      Máx 12%: <strong className="text-[var(--sig-warn)]">{currentMod.maxAbsenceHours}</strong>
                    </span>
                  </div>
                )}
              </div>

              {/* Fecha y Horas */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-mono-tabular text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink-muted)] mb-1.5 flex items-center gap-1">
                    <Calendar size={12} className="text-[var(--sig-active)]" /> Fecha
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[3px] px-3 py-2 text-xs font-mono-tabular text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)]"
                  />
                </div>

                <div>
                  <label className="font-mono-tabular text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink-muted)] mb-1.5 flex items-center gap-1">
                    <Clock size={12} className="text-[var(--sig-active)]" /> Horas perdidas
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      required
                      min={0.5}
                      max={8}
                      step={0.5}
                      value={hours}
                      onChange={(e) => setHours(Number(e.target.value))}
                      className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[3px] px-3 py-2 text-xs font-mono-tabular text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)]"
                    />
                    <div className="flex gap-1">
                      {[1, 2, 3].map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => setHours(h)}
                          className={`px-2.5 py-2 font-mono-tabular text-[11px] font-bold rounded-[3px] border transition-colors cursor-pointer ${
                            hours === h
                              ? 'bg-[var(--sig-active-bg)] text-[var(--sig-active)] border-[var(--sig-active)]'
                              : 'bg-[var(--bg-inset)] text-[var(--ink-secondary)] border-[var(--rule-hairline)] hover:text-[var(--ink-primary)]'
                          }`}
                        >
                          {h}h
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Estado de Justificación */}
              <div>
                <label className="font-mono-tabular text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink-muted)] block mb-1.5">
                  Tipo de Falta
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setJustified(false)}
                    className={`py-2 px-3 text-xs font-semibold rounded-[3px] border transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                      !justified
                        ? 'bg-[var(--sig-danger-bg)] text-[var(--sig-danger)] border-[rgba(248,113,113,0.45)]'
                        : 'bg-[var(--bg-inset)] text-[var(--ink-secondary)] border-[var(--rule-hairline)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    <X size={13} /> Sin Justificar
                  </button>

                  <button
                    type="button"
                    onClick={() => setJustified(true)}
                    className={`py-2 px-3 text-xs font-semibold rounded-[3px] border transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                      justified
                        ? 'bg-[var(--sig-ok-bg)] text-[var(--sig-ok)] border-[rgba(74,222,128,0.45)]'
                        : 'bg-[var(--bg-inset)] text-[var(--ink-secondary)] border-[var(--rule-hairline)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    <Check size={13} /> Justificada
                  </button>
                </div>
              </div>

              {/* Motivo */}
              <div>
                <label className="font-mono-tabular text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink-muted)] mb-1.5 flex items-center gap-1">
                  <FileText size={12} /> Motivo / Observaciones (opcional)
                </label>
                <textarea
                  rows={2}
                  maxLength={200}
                  placeholder="Ej. Cita médica, huelga de transporte, trámite oficial..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[3px] px-3 py-2 text-xs text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:outline-none focus:border-[var(--sig-active)] resize-none"
                />
              </div>
            </div>

            {/* Pie */}
            <div className="px-5 py-3 border-t border-[var(--rule-hairline)] bg-[var(--bg-inset)] flex justify-end items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                disabled={isPending}
                className="px-4 py-2 rounded-[3px] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] bg-[var(--bg-elevated)] border border-[var(--rule-medium)] transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="px-5 py-2 rounded-[3px] bg-[var(--sig-active)] hover:bg-[#4adeaa] text-[#05140e] text-xs font-bold transition-colors flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {isPending ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    Guardando...
                  </>
                ) : (
                  <>
                    <Plus size={14} strokeWidth={2.5} />
                    Registrar Falta
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
