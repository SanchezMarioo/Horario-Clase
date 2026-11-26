'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '@clerk/nextjs';
import Link from 'next/link';
import {
  X,
  Calendar,
  Clock,
  AlertCircle,
  ShieldAlert,
  Loader2,
  BookOpen,
  Send,
  Pencil,
  Star,
} from 'lucide-react';
import { toast } from 'sonner';
import { AcademicEvent, CalendarEventType, EventPriority } from '@/types/calendar';
import { SubjectId } from '@/types/schedule';
import { SUBJECT_MODULES } from '@/data/scheduleData';
import { createEventAction, updateEventAction } from '@/app/actions/calendar';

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
  const [priority, setPriority] = useState<EventPriority>('medium');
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
        setPriority(eventToEdit.priority);
        setDescription(eventToEdit.description || '');
        setIsOfficial(eventToEdit.isOfficial);
      } else {
        setTitle('');
        setType('exam');
        setSubjectId('sub-multimedia');
        setDate(defaultDate || getInitialDate());
        setTime('');
        setPriority('medium');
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
      toast.error('Por favor introduce un título para la tarea o examen');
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
                priority,
                description: description.trim() ? description.trim() : undefined,
                isOfficial: isAdmin ? isOfficial : eventToEdit.isOfficial,
              })
            : await createEventAction({
                title: title.trim(),
                type,
                subjectId,
                date,
                time: time || undefined,
                priority,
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
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-[2px] overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="relative w-full max-w-xl bg-[var(--bg-panel)] border border-[var(--rule-strong)] border-t-2 border-t-[var(--sig-active)] rounded-[4px] shadow-2xl flex flex-col max-h-[92vh] overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="px-5 py-4 border-b border-[var(--rule-hairline)] flex items-start justify-between gap-4 bg-[var(--bg-inset)] shrink-0">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[2px] bg-[var(--sig-active-bg)] border border-[rgba(52,211,153,0.4)] text-[var(--sig-active)] font-mono-tabular text-[10.5px] font-semibold uppercase tracking-[0.06em]">
                {isEditing ? (
                  <>
                    <Pencil size={11} /> Modo Edición
                  </>
                ) : (
                  <>
                    <Calendar size={11} /> Calendario DM2A
                  </>
                )}
              </span>
              <span className="font-mono-tabular text-[10px] font-semibold text-[var(--sig-warn)] bg-[var(--sig-warn-bg)] px-2 py-0.5 rounded-[2px] border border-[rgba(245,158,11,0.35)]">
                SOLO ADMINS
              </span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--ink-primary)]">
              {isEditing ? 'Editar Tarea o Examen' : 'Añadir Tarea o Examen'}
            </h2>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
              {isEditing
                ? 'Modifica los detalles, fecha límite o temática de esta entrega.'
                : 'Publica entregas o fechas clave en la agenda compartida del grupo.'}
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
            <div className="grid grid-cols-4 gap-2">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className="tech-skeleton h-9 w-full block" />
              ))}
            </div>
            <span className="tech-skeleton h-10 w-full block" />
            <span className="tech-skeleton h-10 w-full block" />
            <div className="grid grid-cols-2 gap-3">
              <span className="tech-skeleton h-10 w-full block" />
              <span className="tech-skeleton h-10 w-full block" />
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
            <p className="text-xs text-[var(--ink-secondary)] max-w-sm leading-relaxed">
              Debes iniciar sesión con tu cuenta para acceder a la gestión del calendario.
            </p>
            <Link
              href="/sign-in"
              className="mt-2 px-5 py-2 rounded-[4px] bg-[var(--sig-active)] hover:bg-[#4adeaa] text-[#05140e] text-xs font-bold transition-colors"
            >
              Iniciar Sesión
            </Link>
          </div>
        ) : !isAdmin ? (
          <div className="p-8 text-center flex flex-col items-center gap-3">
            <div className="p-3 rounded-[4px] bg-[var(--sig-warn-bg)] border border-[rgba(245,158,11,0.35)] text-[var(--sig-warn)]">
              <ShieldAlert size={28} />
            </div>
            <h3 className="font-display text-base font-bold text-[var(--ink-primary)]">
              Acceso Exclusivo para Administradores
            </h3>
            <p className="text-xs text-[var(--ink-secondary)] max-w-md leading-relaxed">
              El calendario oficial de exámenes y tareas solo puede ser modificado por delegados o administradores del curso.
            </p>
            <div className="p-3 rounded-[3px] bg-[var(--bg-inset)] border border-[var(--rule-medium)] text-xs text-[var(--ink-secondary)] max-w-md text-left">
              <strong>¿Eres delegado o profesor?</strong> Puedes activarte introduciendo el código de invitación en el <strong>Panel Admin</strong>.
            </div>
            <div className="flex gap-2.5 mt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-[3px] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] bg-[var(--bg-elevated)] border border-[var(--rule-medium)] cursor-pointer"
              >
                Cerrar
              </button>
              <Link
                href="/admin"
                className="px-4 py-2 rounded-[3px] bg-[var(--sig-active)] hover:bg-[#4adeaa] text-[#05140e] text-xs font-bold transition-colors cursor-pointer"
              >
                Ir al Panel Admin
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              {/* Tipo de evento */}
              <div>
                <label className="font-mono-tabular text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink-muted)] block mb-1.5">
                  Tipo de Evento
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'exam', label: 'Examen', activeClass: 'bg-[rgba(248,113,113,0.14)] text-[#fca5a5] border-[rgba(248,113,113,0.45)]' },
                    { id: 'assignment', label: 'Tarea', activeClass: 'bg-[rgba(56,189,248,0.14)] text-[#7dd3fc] border-[rgba(56,189,248,0.45)]' },
                    { id: 'project', label: 'Proyecto', activeClass: 'bg-[rgba(251,191,36,0.14)] text-[#fde68a] border-[rgba(251,191,36,0.45)]' },
                    { id: 'reminder', label: 'Aviso', activeClass: 'bg-[var(--sig-active-bg)] text-[var(--sig-active)] border-[var(--sig-active)]' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setType(t.id as CalendarEventType)}
                      className={`py-2 px-3 text-xs font-semibold rounded-[3px] border transition-colors cursor-pointer ${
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

              {/* Título */}
              <div>
                <label className="font-mono-tabular text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink-muted)] block mb-1.5">
                  Título del Evento <span className="text-[var(--sig-danger)]">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  placeholder="Ej. Examen Tema 2 o Entrega Práctica 1"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[3px] px-3 py-2 text-xs sm:text-sm text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:outline-none focus:border-[var(--sig-active)]"
                />
              </div>

              {/* Módulo */}
              <div>
                <label className="font-mono-tabular text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink-muted)] mb-1.5 flex items-center gap-1.5">
                  <BookOpen size={12} className="text-[var(--sig-active)]" /> Módulo / Asignatura
                </label>
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value as SubjectId | 'general')}
                  className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[3px] px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)] cursor-pointer"
                >
                  <option value="general">Aviso General (Todo el curso DM2A)</option>
                  {SUBJECT_MODULES.map((mod) => (
                    <option key={mod.id} value={mod.id}>
                      [{mod.code}] {mod.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Fecha y Hora */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-mono-tabular text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink-muted)] mb-1.5 flex items-center gap-1.5">
                    <Calendar size={12} className="text-[var(--sig-active)]" /> Fecha <span className="text-[var(--sig-danger)]">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[3px] px-3 py-2 text-xs font-mono-tabular text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)] cursor-pointer"
                  />
                </div>

                <div>
                  <label className="font-mono-tabular text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink-muted)] mb-1.5 flex items-center gap-1.5">
                    <Clock size={12} className="text-[var(--sig-active)]" /> Hora Límite (opcional)
                  </label>
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[3px] px-3 py-2 text-xs font-mono-tabular text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)] cursor-pointer"
                  />
                </div>
              </div>

              {/* Prioridad */}
              <div>
                <label className="font-mono-tabular text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink-muted)] block mb-1.5">
                  Prioridad
                </label>
                <div className="flex gap-2">
                  {[
                    { id: 'low', label: 'Baja', dot: 'bg-[var(--ink-muted)]', active: 'bg-[var(--bg-elevated)] border-[var(--rule-strong)] text-[var(--ink-primary)]' },
                    { id: 'medium', label: 'Media', dot: 'bg-[var(--sig-warn)]', active: 'bg-[var(--sig-warn-bg)] border-[rgba(245,158,11,0.45)] text-[var(--sig-warn)]' },
                    { id: 'high', label: 'Alta', dot: 'bg-[var(--sig-danger)]', active: 'bg-[var(--sig-danger-bg)] border-[rgba(248,113,113,0.45)] text-[var(--sig-danger)]' },
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPriority(p.id as EventPriority)}
                      className={`flex-1 py-2 px-3 text-xs font-semibold rounded-[3px] border transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                        priority === p.id
                          ? p.active
                          : 'bg-[var(--bg-inset)] border-[var(--rule-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full ${p.dot}`} />
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Detalles */}
              <div>
                <label className="font-mono-tabular text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink-muted)] block mb-1.5">
                  Temario o Detalles (opcional)
                </label>
                <textarea
                  rows={3}
                  placeholder="Temas que entran, formato de entrega, enlace a repositorio o apuntes..."
                  value={description}
                  maxLength={500}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[3px] px-3 py-2 text-xs text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:outline-none focus:border-[var(--sig-active)] resize-none"
                />
              </div>

              {/* Checkbox Oficial */}
              <label className="flex items-center gap-3 p-3 rounded-[3px] bg-[var(--sig-event-bg)] border border-[rgba(251,191,36,0.3)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isOfficial}
                  onChange={(e) => setIsOfficial(e.target.checked)}
                  className="w-4 h-4 accent-[var(--sig-active)] cursor-pointer"
                />
                <div className="flex flex-col">
                  <span className="text-xs font-semibold text-[var(--ink-primary)] inline-flex items-center gap-1.5">
                    <Star size={12} className="text-[var(--sig-event)]" /> Marcar como Evento Oficial DM2A
                  </span>
                  <span className="text-[11px] text-[var(--ink-secondary)]">
                    Destacará con distintivo oficial en el calendario de todo el grupo.
                  </span>
                </div>
              </label>
            </div>

            {/* Pie */}
            <div className="px-5 py-3.5 border-t border-[var(--rule-hairline)] bg-[var(--bg-inset)] flex justify-end items-center gap-2.5 shrink-0">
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
                    {isEditing ? 'Guardando...' : 'Publicando...'}
                  </>
                ) : (
                  <>
                    {isEditing ? <Pencil size={14} /> : <Send size={14} />}
                    {isEditing ? 'Guardar Cambios' : 'Publicar en el Calendario'}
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
