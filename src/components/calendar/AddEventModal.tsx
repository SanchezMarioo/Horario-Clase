'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '@clerk/nextjs';
import Link from 'next/link';
import { X, Loader2, Send, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { AcademicEvent, CalendarEventType } from '@/types/calendar';
import { SubjectId } from '@/types/schedule';
import { SUBJECT_MODULES } from '@/data/scheduleData';
import { createEventAction, updateEventAction } from '@/app/actions/calendar';
import DatePicker from '@/components/ui/DatePicker';

interface AddEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEventAdded?: () => void;
  defaultDate?: string;
  isAdmin?: boolean;
  eventToEdit?: AcademicEvent | null;
}

export default function AddEventModal({
  isOpen,
  onClose,
  onEventAdded,
  defaultDate,
  isAdmin = false,
  eventToEdit,
}: AddEventModalProps) {
  const { isSignedIn, isLoaded } = useAuth();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const getInitialDate = () => {
    if (defaultDate) return defaultDate;
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const isEditing = Boolean(eventToEdit);

  const [title, setTitle] = useState('');
  const [type, setType] = useState<CalendarEventType>('exam');
  const [subjectId, setSubjectId] = useState<SubjectId | 'general'>('sub-multimedia');
  const [date, setDate] = useState(getInitialDate());
  const [time, setTime] = useState('');
  const [description, setDescription] = useState('');
  const [isOfficial, setIsOfficial] = useState(true);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (isOpen) {
      if (eventToEdit) {
        setTitle(eventToEdit.title);
        setType(eventToEdit.type);
        setSubjectId(eventToEdit.subjectId);
        setDate(eventToEdit.date);
        setTime(eventToEdit.time || '');
        setDescription(eventToEdit.description || '');
        setIsOfficial(eventToEdit.isOfficial);
      } else {
        setTitle('');
        setType('exam');
        setSubjectId('sub-multimedia');
        setDate(defaultDate || getInitialDate());
        setTime('');
        setDescription('');
        setIsOfficial(true);
      }
    }
  }, [isOpen, eventToEdit, defaultDate]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !mounted) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      toast.error('Introduce un título para la tarea o examen');
      return;
    }

    startTransition(async () => {
      try {
        const res =
          isEditing && eventToEdit
            ? await updateEventAction({
                id: eventToEdit.id,
                title: title.trim(),
                type,
                subjectId,
                date,
                time: time || undefined,
                priority: eventToEdit.priority,
                description: description.trim() ? description.trim() : undefined,
                isOfficial: isAdmin ? isOfficial : eventToEdit.isOfficial,
              })
            : await createEventAction({
                title: title.trim(),
                type,
                subjectId,
                date,
                time: time || undefined,
                priority: 'medium',
                description: description.trim() ? description.trim() : undefined,
                isOfficial: isAdmin ? isOfficial : true,
              });

        if (!res.success) {
          toast.error(isEditing ? 'Error al actualizar el evento' : 'Error al guardar el evento', {
            description: res.error || 'No se pudo registrar el evento.',
          });
          return;
        }

        toast.success(
          isEditing ? 'Evento actualizado' : 'Evento publicado en la agenda',
          {
            description: isEditing
              ? `"${title}" modificado correctamente.`
              : `"${title}" ya es visible para todo DM2A.`,
          }
        );

        if (!isEditing) {
          setTitle('');
          setDescription('');
          setTime('');
        }
        if (onEventAdded) onEventAdded();
        onClose();
      } catch (error) {
        toast.error('Error de conexión', {
          description: error instanceof Error ? error.message : 'Error inesperado del servidor.',
        });
      }
    });
  };

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-add-event-title"
      className="modal-backdrop-in fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-[#1a1916]/45 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-panel-in relative w-full max-w-xl bg-[var(--bg-panel)] border border-[var(--rule-strong)] rounded-[2px] shadow-[0_16px_36px_rgba(26,25,22,0.18)] flex flex-col max-h-[92vh] overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[var(--rule-medium)] flex items-start justify-between gap-4 bg-[var(--bg-inset)] shrink-0">
          <div>
            <h2
              id="modal-add-event-title"
              className="text-lg font-bold text-[var(--ink-primary)]"
            >
              {isEditing ? 'Editar tarea o examen' : 'Añadir tarea o examen'}
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              {isEditing
                ? 'Modifica fecha, título o detalles de esta entrega.'
                : 'Solo delegados o administradores pueden publicar fechas compartidas.'}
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
            <div className="grid grid-cols-4 gap-2">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className="tech-skeleton h-9 w-full block" />
              ))}
            </div>
            <span className="tech-skeleton h-10 w-full block" />
            <span className="tech-skeleton h-10 w-full block" />
          </div>
        ) : !isSignedIn ? (
          <div className="p-6 flex flex-col gap-3">
            <h3 className="text-base font-bold text-[var(--ink-primary)]">
              Inicio de sesión requerido
            </h3>
            <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
              Inicia sesión con tu cuenta para acceder a la gestión de exámenes y entregas del grupo.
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
        ) : !isAdmin ? (
          <div className="p-6 flex flex-col gap-3">
            <h3 className="text-base font-bold text-[var(--ink-primary)]">
              Solo delegados y administradores
            </h3>
            <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
              Las fechas del calendario compartido solo pueden crearlas o editarlas los administradores del grupo. Si eres delegado, solicita acceso desde el panel de administración.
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
                href="/admin"
                className="px-4 py-2 rounded-[2px] bg-[var(--sig-active)] hover:bg-[var(--sig-active-hover)] text-[var(--sig-active-ink)] text-xs font-bold transition-colors"
              >
                Ir a Admin
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              <div>
                <span
                  id="event-type-label"
                  className="text-xs font-semibold text-[var(--ink-secondary)] block mb-1.5"
                >
                  Tipo de evento
                </span>
                <div role="group" aria-labelledby="event-type-label" className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    {
                      id: 'exam',
                      label: 'Examen',
                      activeClass: 'bg-[var(--sig-danger-bg)] text-[var(--sig-danger)] border-[rgba(168,53,36,0.45)]',
                    },
                    {
                      id: 'assignment',
                      label: 'Tarea',
                      activeClass: 'bg-[var(--sig-task-bg)] text-[var(--sig-task)] border-[rgba(107,83,44,0.45)]',
                    },
                    {
                      id: 'project',
                      label: 'Proyecto',
                      activeClass: 'bg-[var(--sig-event-bg)] text-[var(--sig-event)] border-[rgba(138,86,18,0.45)]',
                    },
                    {
                      id: 'reminder',
                      label: 'Aviso',
                      activeClass: 'bg-[var(--sig-ok-bg)] text-[var(--sig-ok)] border-[rgba(46,107,70,0.45)]',
                    },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setType(t.id as CalendarEventType)}
                      className={`py-2 px-3 text-xs font-semibold rounded-[2px] border transition-colors cursor-pointer ${
                        type === t.id
                          ? t.activeClass
                          : 'bg-[var(--bg-inset)] border-[var(--rule-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="modal-event-title"
                  className="text-xs font-semibold text-[var(--ink-secondary)] block mb-1.5"
                >
                  Título <span className="text-[var(--sig-danger)]">*</span>
                </label>
                <input
                  id="modal-event-title"
                  type="text"
                  required
                  maxLength={100}
                  placeholder="Ej. Parcial Jetpack Compose / Entrega API REST"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[2px] px-3 py-2 text-xs sm:text-sm text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:outline-none focus:border-[var(--sig-active)]"
                />
              </div>

              <div>
                <label
                  htmlFor="modal-event-subject"
                  className="text-xs font-semibold text-[var(--ink-secondary)] block mb-1.5"
                >
                  Módulo / Asignatura
                </label>
                <select
                  id="modal-event-subject"
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value as SubjectId | 'general')}
                  className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[2px] px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)] cursor-pointer"
                >
                  <option value="general">Aviso general (todo el curso DM2A)</option>
                  {SUBJECT_MODULES.map((mod) => (
                    <option key={mod.id} value={mod.id}>
                      [{mod.code}] {mod.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="modal-event-date"
                    className="text-xs font-semibold text-[var(--ink-secondary)] block mb-1.5"
                  >
                    Fecha <span className="text-[var(--sig-danger)]">*</span>
                  </label>
                  <DatePicker id="modal-event-date" value={date} onChange={setDate} />
                </div>

                <div>
                  <label
                    htmlFor="modal-event-time"
                    className="text-xs font-semibold text-[var(--ink-secondary)] block mb-1.5"
                  >
                    Hora límite (opcional)
                  </label>
                  <input
                    id="modal-event-time"
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[2px] px-3 py-2 text-xs font-mono-tabular text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)] cursor-pointer"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="modal-event-description"
                  className="text-xs font-semibold text-[var(--ink-secondary)] block mb-1.5"
                >
                  Temario o detalles (opcional)
                </label>
                <textarea
                  id="modal-event-description"
                  rows={3}
                  placeholder="Temas incluidos, aula, formato de entrega..."
                  value={description}
                  maxLength={500}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[2px] px-3 py-2 text-xs text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:outline-none focus:border-[var(--sig-active)] resize-none"
                />
              </div>

              <label className="flex items-start gap-3 p-3 rounded-[2px] bg-[var(--bg-inset)] border border-[var(--rule-medium)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isOfficial}
                  onChange={(e) => setIsOfficial(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[var(--sig-active)] cursor-pointer"
                />
                <div className="flex flex-col">
                  <span className="text-xs font-semibold text-[var(--ink-primary)]">
                    Marcar como evento oficial de DM2A
                  </span>
                  <span className="text-xs text-[var(--ink-muted)]">
                    Se destacará en el calendario compartido de todo el grupo.
                  </span>
                </div>
              </label>
            </div>

            <div className="px-5 py-3.5 border-t border-[var(--rule-medium)] bg-[var(--bg-inset)] flex justify-end items-center gap-2.5 shrink-0">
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
                disabled={isPending}
                className="px-4 py-2 rounded-[2px] bg-[var(--sig-active)] hover:bg-[var(--sig-active-hover)] text-[var(--sig-active-ink)] text-xs font-bold transition-colors flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {isPending ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    {isEditing ? 'Guardando...' : 'Publicando...'}
                  </>
                ) : (
                  <>
                    {isEditing ? <Pencil size={14} /> : <Send size={14} />}
                    {isEditing ? 'Guardar cambios' : 'Publicar en calendario'}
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
