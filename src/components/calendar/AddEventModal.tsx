'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { useAuth } from '@clerk/nextjs';
import { Loader2, Send, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { AcademicEvent, CalendarEventType } from '@/types/calendar';
import { SubjectId } from '@/types/schedule';
import { SUBJECT_MODULES } from '@/data/scheduleData';
import { EVENT_TYPE_META, getLocalTodayIso } from '@/lib/calendarUtils';
import { createEventAction, updateEventAction } from '@/app/actions/calendar';
import DatePicker from '@/components/ui/DatePicker';
import ModalDialog from '@/components/ui/ModalDialog';
import ModalAuthGate from '@/components/auth/ModalAuthGate';

interface AddEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEventAdded?: () => void;
  defaultDate?: string;
  isAdmin?: boolean;
  eventToEdit?: AcademicEvent | null;
}

const EVENT_TYPE_OPTIONS: CalendarEventType[] = [
  'exam',
  'assignment',
  'project',
  'reminder',
];

export default function AddEventModal({
  isOpen,
  onClose,
  onEventAdded,
  defaultDate,
  isAdmin = false,
  eventToEdit,
}: AddEventModalProps) {
  const { isSignedIn, isLoaded } = useAuth();
  const isEditing = Boolean(eventToEdit);

  const [title, setTitle] = useState('');
  const [type, setType] = useState<CalendarEventType>('exam');
  const [subjectId, setSubjectId] = useState<SubjectId | 'general'>('sub-multimedia');
  const [date, setDate] = useState(() => defaultDate || getLocalTodayIso());
  const [time, setTime] = useState('');
  const [description, setDescription] = useState('');
  const [isOfficial, setIsOfficial] = useState(true);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!isOpen) return;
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
      setDate(defaultDate || getLocalTodayIso());
      setTime('');
      setDescription('');
      setIsOfficial(true);
    }
  }, [isOpen, eventToEdit, defaultDate]);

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

        const successTitle = isEditing
          ? 'Evento actualizado'
          : 'Evento publicado en la agenda';
        const defaultDesc = isEditing
          ? `"${title}" modificado correctamente.`
          : `"${title}" ya es visible para todo DM2A.`;

        if (res.message && res.message.includes('iCloud falló')) {
          toast.warning(successTitle, { description: res.message });
        } else {
          toast.success(successTitle, {
            description: res.message || defaultDesc,
          });
        }

        if (!isEditing) {
          setTitle('');
          setDescription('');
          setTime('');
        }
        onEventAdded?.();
        onClose();
      } catch (error) {
        toast.error('Error de conexión', {
          description: error instanceof Error ? error.message : 'Error inesperado del servidor.',
        });
      }
    });
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Editar tarea o examen' : 'Añadir tarea o examen'}
      subtitle={
        isEditing
          ? 'Modifica fecha, título o detalles de esta entrega.'
          : 'Solo delegados o administradores pueden publicar fechas compartidas.'
      }
      titleId="modal-add-event-title"
      maxWidthClass="max-w-xl"
      zIndexClass="z-[9999]"
    >
      <ModalAuthGate
        isLoaded={isLoaded}
        isSignedIn={isSignedIn}
        requireAdmin={true}
        isAdmin={isAdmin}
        onClose={onClose}
        signInDescription="Inicia sesión con tu cuenta para acceder a la gestión de exámenes y entregas del grupo."
        loadingSkeleton={
          <div className="p-5 space-y-4" aria-busy="true">
            <div className="grid grid-cols-4 gap-2">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className="tech-skeleton h-9 w-full block" />
              ))}
            </div>
            <span className="tech-skeleton h-10 w-full block" />
            <span className="tech-skeleton h-10 w-full block" />
          </div>
        }
      >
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
                {EVENT_TYPE_OPTIONS.map((typeId) => {
                  const meta = EVENT_TYPE_META[typeId];
                  return (
                    <button
                      key={typeId}
                      type="button"
                      onClick={() => setType(typeId)}
                      className={`py-2 px-3 text-xs font-semibold rounded-[2px] border transition-colors cursor-pointer ${
                        type === typeId
                          ? meta.activeClass
                          : 'bg-[var(--bg-inset)] border-[var(--rule-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      {meta.label}
                    </button>
                  );
                })}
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
      </ModalAuthGate>
    </ModalDialog>
  );
}
