'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '@clerk/nextjs';
import { X, Plus, Loader2, Check } from 'lucide-react';
import { toast } from 'sonner';
import { SubjectId } from '@/types/schedule';
import {
  SUBJECT_MODULES,
  SUBJECT_MAP,
  getScheduleBreakdownForDate,
} from '@/data/scheduleData';
import {
  addAbsenceAction,
  addFullDayAbsencesAction,
} from '@/app/actions/absences';
import DatePicker from '@/components/ui/DatePicker';

interface AddAbsenceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAbsenceAdded?: () => void;
  defaultSubjectId?: SubjectId;
  defaultDate?: string;
}

export default function AddAbsenceModal({
  isOpen,
  onClose,
  onAbsenceAdded,
  defaultSubjectId,
  defaultDate,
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

  const [mode, setMode] = useState<'single' | 'full-day'>('single');
  const [subjectId, setSubjectId] = useState<SubjectId>(
    defaultSubjectId || 'sub-multimedia'
  );
  const [date, setDate] = useState<string>(defaultDate || getTodayStr());
  const [hours, setHours] = useState<number>(1);
  const [justified, setJustified] = useState<boolean>(false);
  const [notes, setNotes] = useState<string>('');
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!isOpen) return;
    setMode('single');
    if (defaultSubjectId) {
      setSubjectId(defaultSubjectId);
    }
    setDate(defaultDate || getTodayStr());
  }, [isOpen, defaultSubjectId, defaultDate]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !mounted) return null;

  const currentMod = SUBJECT_MAP[subjectId];
  const dayBreakdown = getScheduleBreakdownForDate(date);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    startTransition(async () => {
      try {
        if (mode === 'full-day') {
          if (dayBreakdown.items.length === 0) {
            toast.error('Sin clases este día', {
              description: `${dayBreakdown.dayLabel} no tiene módulos lectivos en el horario.`,
            });
            return;
          }

          const res = await addFullDayAbsencesAction({
            date,
            justified,
            notes: notes.trim() ? notes.trim() : undefined,
          });

          if (!res.success) {
            toast.error('Error al registrar el día entero', {
              description: res.error || 'Verifica los datos e inténtalo de nuevo.',
            });
            return;
          }

          toast.success('Día entero registrado', {
            description: `Se han anotado ${dayBreakdown.totalHours}h (${dayBreakdown.items.length} módulos) el ${date}.`,
          });

          setNotes('');
          if (onAbsenceAdded) onAbsenceAdded();
          onClose();
          return;
        }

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
      aria-labelledby="modal-add-absence-title"
      className="modal-backdrop-in fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-[#1a1916]/45 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-panel-in relative w-full max-w-lg bg-[var(--bg-panel)] border border-[var(--rule-strong)] rounded-[2px] shadow-[0_16px_36px_rgba(26,25,22,0.18)] flex flex-col max-h-[90vh] overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[var(--rule-medium)] flex items-start justify-between gap-3 bg-[var(--bg-inset)] shrink-0">
          <div>
            <h2
              id="modal-add-absence-title"
              className="text-lg font-bold text-[var(--ink-primary)]"
            >
              Registrar falta de asistencia
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              Registro personal sobre el límite del 12% por módulo.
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

        {!isLoaded ? (
          <div className="p-5 space-y-4" aria-busy="true">
            <span className="tech-skeleton h-9 w-full block" />
            <div className="grid grid-cols-2 gap-3">
              <span className="tech-skeleton h-9 w-full block" />
              <span className="tech-skeleton h-9 w-full block" />
            </div>
            <span className="tech-skeleton h-14 w-full block" />
          </div>
        ) : !isSignedIn ? (
          <div className="p-6 flex flex-col gap-3">
            <h3 className="text-base font-bold text-[var(--ink-primary)]">
              Necesitas iniciar sesión
            </h3>
            <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
              Las faltas son privadas por alumno. Entra con tu cuenta para guardar tus ausencias y calcular tu margen real del 12%.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-[2px] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] bg-[var(--bg-inset)] border border-[var(--rule-medium)] cursor-pointer"
              >
                Cerrar
              </button>
              <a
                href="/sign-in"
                className="px-4 py-2 rounded-[2px] bg-[var(--sig-active)] hover:bg-[var(--sig-active-hover)] text-[var(--sig-active-ink)] text-xs font-bold transition-colors"
              >
                Iniciar sesión
              </a>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              <div>
                <span className="text-xs font-semibold text-[var(--ink-secondary)] block mb-1.5">
                  Modo de registro
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMode('single')}
                    className={`py-2 px-3 text-xs font-semibold rounded-[2px] border transition-colors cursor-pointer ${
                      mode === 'single'
                        ? 'bg-[var(--ink-primary)] border-[var(--ink-primary)] text-[var(--bg-panel)]'
                        : 'bg-[var(--bg-inset)] border-[var(--rule-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    Por módulo
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('full-day')}
                    className={`py-2 px-3 text-xs font-semibold rounded-[2px] border transition-colors cursor-pointer ${
                      mode === 'full-day'
                        ? 'bg-[var(--ink-primary)] border-[var(--ink-primary)] text-[var(--bg-panel)]'
                        : 'bg-[var(--bg-inset)] border-[var(--rule-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    Día entero ({dayBreakdown.totalHours > 0 ? `${dayBreakdown.totalHours}h` : '0h'})
                  </button>
                </div>
              </div>

              {mode === 'single' ? (
                <>
                  <div>
                    <label
                      htmlFor="modal-absence-subject"
                      className="text-xs font-semibold text-[var(--ink-secondary)] block mb-1.5"
                    >
                      Módulo / Asignatura
                    </label>
                    <select
                      id="modal-absence-subject"
                      value={subjectId}
                      onChange={(e) => setSubjectId(e.target.value as SubjectId)}
                      className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[2px] px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)]"
                    >
                      {SUBJECT_MODULES.map((mod) => (
                        <option key={mod.id} value={mod.id}>
                          [{mod.code}] {mod.name} (Límite 12%: {mod.maxAbsenceHours})
                        </option>
                      ))}
                    </select>

                    {currentMod && (
                      <div className="mt-2 px-3 py-2 border-y border-[var(--rule-hairline)] bg-[var(--bg-inset)] flex items-center justify-between font-mono-tabular text-xs text-[var(--ink-secondary)]">
                        <span>
                          Carga: <strong className="text-[var(--ink-primary)]">{currentMod.weeklyHours}</strong>
                        </span>
                        <span>
                          Máx 12%: <strong className="text-[var(--sig-warn)]">{currentMod.maxAbsenceHours}</strong>
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="modal-absence-date"
                        className="text-xs font-semibold text-[var(--ink-secondary)] block mb-1.5"
                      >
                        Fecha
                      </label>
                      <DatePicker id="modal-absence-date" value={date} onChange={setDate} />
                    </div>

                    <div>
                      <label
                        htmlFor="modal-absence-hours"
                        className="text-xs font-semibold text-[var(--ink-secondary)] block mb-1.5"
                      >
                        Horas perdidas
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          id="modal-absence-hours"
                          type="number"
                          required
                          min={0.5}
                          max={8}
                          step={0.5}
                          value={hours}
                          onChange={(e) => setHours(Number(e.target.value))}
                          className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[2px] px-3 py-2 text-xs font-mono-tabular text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)]"
                        />
                        <div className="flex gap-1">
                          {[1, 2, 3].map((h) => (
                            <button
                              key={h}
                              type="button"
                              onClick={() => setHours(h)}
                              className={`px-2.5 py-2 font-mono-tabular text-xs font-bold rounded-[2px] border transition-colors cursor-pointer ${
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
                </>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="modal-absence-date"
                      className="text-xs font-semibold text-[var(--ink-secondary)] block mb-1.5"
                    >
                      Fecha del día completo
                    </label>
                    <DatePicker id="modal-absence-date" value={date} onChange={setDate} />
                  </div>

                  <div className="px-3 py-2.5 border border-[var(--rule-medium)] rounded-[2px] bg-[var(--bg-inset)] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[var(--ink-primary)]">
                        Horario del {dayBreakdown.dayLabel}
                      </span>
                      <span className="font-mono-tabular font-bold text-[var(--sig-warn)]">
                        {dayBreakdown.totalHours > 0
                          ? `${dayBreakdown.totalHours}h · ${dayBreakdown.items.length} módulos`
                          : 'Sin clases'}
                      </span>
                    </div>

                    {dayBreakdown.items.length === 0 ? (
                      <p className="text-xs text-[var(--sig-danger)] m-0">
                        No hay clases programadas en fin de semana. Elige un día de lunes a viernes.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {dayBreakdown.items.map((item) => {
                          const mod = SUBJECT_MAP[item.subjectId];
                          return (
                            <span
                              key={item.subjectId}
                              title={mod?.name || item.subjectId}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-[2px] bg-[var(--bg-panel)] border border-[var(--rule-hairline)] font-mono-tabular text-[11px] text-[var(--ink-primary)]"
                            >
                              <strong className="text-[var(--sig-active)]">
                                {mod?.code || item.subjectId}
                              </strong>
                              <span className="text-[var(--ink-secondary)]">{item.hours}h</span>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div>
                <span
                  id="modal-absence-type-label"
                  className="text-xs font-semibold text-[var(--ink-secondary)] block mb-1.5"
                >
                  Tipo de falta
                </span>
                <div role="group" aria-labelledby="modal-absence-type-label" className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setJustified(false)}
                    className={`py-2 px-3 text-xs font-semibold rounded-[2px] border transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                      !justified
                        ? 'bg-[var(--sig-danger-bg)] text-[var(--sig-danger)] border-[rgba(168,53,36,0.45)]'
                        : 'bg-[var(--bg-inset)] text-[var(--ink-secondary)] border-[var(--rule-hairline)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    <X size={13} /> Sin justificar
                  </button>

                  <button
                    type="button"
                    onClick={() => setJustified(true)}
                    className={`py-2 px-3 text-xs font-semibold rounded-[2px] border transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                      justified
                        ? 'bg-[var(--sig-ok-bg)] text-[var(--sig-ok)] border-[rgba(46,107,70,0.45)]'
                        : 'bg-[var(--bg-inset)] text-[var(--ink-secondary)] border-[var(--rule-hairline)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    <Check size={13} /> Justificada
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="modal-absence-notes"
                  className="text-xs font-semibold text-[var(--ink-secondary)] block mb-1.5"
                >
                  Motivo u observaciones (opcional)
                </label>
                <textarea
                  id="modal-absence-notes"
                  rows={2}
                  maxLength={200}
                  placeholder="Ej. Cita médica, retraso en transporte, trámite..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[2px] px-3 py-2 text-xs text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:outline-none focus:border-[var(--sig-active)] resize-none"
                />
              </div>
            </div>

            <div className="px-5 py-3 border-t border-[var(--rule-medium)] bg-[var(--bg-inset)] flex justify-end items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                disabled={isPending}
                className="px-4 py-2 rounded-[2px] text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] bg-[var(--bg-panel)] border border-[var(--rule-medium)] transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isPending || (mode === 'full-day' && dayBreakdown.items.length === 0)}
                className="px-4 py-2 rounded-[2px] bg-[var(--sig-active)] hover:bg-[var(--sig-active-hover)] text-[var(--sig-active-ink)] text-xs font-bold transition-colors flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {isPending ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    Guardando...
                  </>
                ) : (
                  <>
                    <Plus size={14} strokeWidth={2.5} />
                    {mode === 'full-day'
                      ? `Registrar día entero (${dayBreakdown.totalHours}h)`
                      : 'Registrar falta'}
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
