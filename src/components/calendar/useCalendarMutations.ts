'use client';

import { useState, useRef, useCallback, useOptimistic, useTransition } from 'react';
import { AcademicEvent } from '@/types/calendar';
import { AbsenceRecord } from '@/types/absence';
import { SUBJECT_MAP } from '@/data/scheduleData';
import { formatAbsenceHours } from '@/lib/calendarUtils';
import {
  deleteEventAction,
  moveEventDateAction,
  toggleEventCompleteAction,
} from '@/app/actions/calendar';
import { deleteAbsenceAction } from '@/app/actions/absences';
import { toast } from 'sonner';

type OptimisticEventAction =
  | { type: 'delete'; id: string }
  | { type: 'toggle'; id: string }
  | { type: 'move'; id: string; date: string };

type OptimisticAbsenceAction = { type: 'delete'; id: string };

interface UseCalendarMutationsArgs {
  events: AcademicEvent[];
  absences: AbsenceRecord[];
  isAdmin: boolean;
  onSelectDate: (dateStr: string) => void;
  onRefresh?: () => void;
  onAbsenceDeleted?: (deletedId: string) => void;
  onAbsenceChanged?: () => void;
}

export function useCalendarMutations({
  events,
  absences,
  isAdmin,
  onSelectDate,
  onRefresh,
  onAbsenceDeleted,
  onAbsenceChanged,
}: UseCalendarMutationsArgs) {
  const [, startTransition] = useTransition();
  const [optimisticEvents, dispatchOptimisticEvent] = useOptimistic(
    events,
    (state: AcademicEvent[], action: OptimisticEventAction) => {
      switch (action.type) {
        case 'delete':
          return state.filter((e) => e.id !== action.id);
        case 'toggle':
          return state.map((e) =>
            e.id === action.id ? { ...e, completed: !e.completed } : e
          );
        case 'move':
          return state.map((e) =>
            e.id === action.id ? { ...e, date: action.date } : e
          );
      }
    }
  );

  const [optimisticAbsences, dispatchOptimisticAbsence] = useOptimistic(
    absences,
    (state: AbsenceRecord[], action: OptimisticAbsenceAction) =>
      state.filter((a) => a.id !== action.id)
  );

  const [draggedEvent, setDraggedEvent] = useState<AcademicEvent | null>(null);
  const draggedEventRef = useRef<AcademicEvent | null>(null);
  const [dragOverDateStr, setDragOverDateStr] = useState<string | null>(null);
  const togglingIdsRef = useRef<Set<string>>(new Set());
  const deletingAbsenceIdsRef = useRef<Set<string>>(new Set());

  const handleDeleteAbsence = useCallback(
    (absence: AbsenceRecord) => {
      if (deletingAbsenceIdsRef.current.has(absence.id)) return;
      const mod = SUBJECT_MAP[absence.subjectId];
      const modLabel = mod
        ? `${mod.code} · ${formatAbsenceHours(absence.hours)}`
        : formatAbsenceHours(absence.hours);

      toast(`¿Eliminar falta (${modLabel})?`, {
        description: 'Se recalculará tu margen del 12% en el módulo.',
        action: {
          label: 'Eliminar',
          onClick: () => {
            if (deletingAbsenceIdsRef.current.has(absence.id)) return;
            deletingAbsenceIdsRef.current.add(absence.id);
            startTransition(async () => {
              dispatchOptimisticAbsence({ type: 'delete', id: absence.id });
              try {
                const res = await deleteAbsenceAction(absence.id);
                if (!res.success) {
                  toast.error('Error al eliminar falta', { description: res.error });
                  return;
                }
                toast.success('Falta eliminada');
                if (onAbsenceDeleted) {
                  onAbsenceDeleted(absence.id);
                } else {
                  onAbsenceChanged?.();
                }
              } catch {
                toast.error('Error de conexión al eliminar la falta');
              } finally {
                deletingAbsenceIdsRef.current.delete(absence.id);
              }
            });
          },
        },
        cancel: { label: 'Cancelar', onClick: () => {} },
      });
    },
    [dispatchOptimisticAbsence, onAbsenceChanged, onAbsenceDeleted]
  );

  const handleDeleteEvent = useCallback(
    (id: string, title: string) => {
      toast(`¿Eliminar "${title}"?`, {
        description: 'Esta acción no se puede deshacer.',
        action: {
          label: 'Eliminar',
          onClick: () => {
            startTransition(async () => {
              dispatchOptimisticEvent({ type: 'delete', id });
              try {
                const res = await deleteEventAction(id);
                if (!res.success) {
                  toast.error('Error al eliminar', { description: res.error });
                  return;
                }
                if (res.message && res.message.includes('iCloud falló')) {
                  toast.warning('Evento eliminado', { description: res.message });
                } else {
                  toast.success('Evento eliminado', {
                    description: res.message,
                  });
                }
                onRefresh?.();
              } catch {
                toast.error('Error de conexión al eliminar el evento');
              }
            });
          },
        },
        cancel: { label: 'Cancelar', onClick: () => {} },
      });
    },
    [dispatchOptimisticEvent, onRefresh]
  );

  const handleToggleEvent = useCallback(
    (id: string) => {
      if (togglingIdsRef.current.has(id)) return;
      togglingIdsRef.current.add(id);

      startTransition(async () => {
        dispatchOptimisticEvent({ type: 'toggle', id });
        try {
          const res = await toggleEventCompleteAction(id);
          if (!res.success) {
            toast.error('Error al actualizar estado', { description: res.error });
            return;
          }
          toast.success(res.data ? 'Marcado como completado' : 'Marcado como pendiente');
          onRefresh?.();
        } catch {
          toast.error('Error de conexión al actualizar el evento');
        } finally {
          togglingIdsRef.current.delete(id);
        }
      });
    },
    [dispatchOptimisticEvent, onRefresh]
  );

  const handleMoveEvent = useCallback(
    (ev: AcademicEvent, targetDateStr: string) => {
      if (ev.date === targetDateStr) return;
      const previousDate = ev.date;

      startTransition(async () => {
        dispatchOptimisticEvent({ type: 'move', id: ev.id, date: targetDateStr });
        onSelectDate(targetDateStr);

        try {
          const res = await moveEventDateAction(ev.id, targetDateStr);
          if (!res.success) {
            onSelectDate(previousDate);
            toast.error('No se pudo mover el evento', { description: res.error });
            return;
          }

          onRefresh?.();
          toast.success(`"${ev.title}" movido al ${targetDateStr}`, {
            description: res.message,
            action: {
              label: 'Deshacer',
              onClick: () => {
                startTransition(async () => {
                  dispatchOptimisticEvent({
                    type: 'move',
                    id: ev.id,
                    date: previousDate,
                  });
                  onSelectDate(previousDate);
                  try {
                    const undoRes = await moveEventDateAction(ev.id, previousDate);
                    if (undoRes.success) {
                      toast.info('Movimiento deshecho');
                      onRefresh?.();
                    } else {
                      onSelectDate(targetDateStr);
                      toast.error('No se pudo deshacer el movimiento', {
                        description: undoRes.error,
                      });
                    }
                  } catch {
                    onSelectDate(targetDateStr);
                    toast.error('Error de conexión al deshacer el movimiento');
                  }
                });
              },
            },
          });
        } catch {
          onSelectDate(previousDate);
          toast.error('Error de conexión al mover el evento');
        }
      });
    },
    [dispatchOptimisticEvent, onRefresh, onSelectDate]
  );

  const handleDragStartEvent = useCallback(
    (e: React.DragEvent, ev: AcademicEvent) => {
      if (!isAdmin) return;
      e.stopPropagation();
      draggedEventRef.current = ev;
      setDraggedEvent(ev);
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', ev.id);
    },
    [isAdmin]
  );

  const handleDragEndEvent = useCallback(() => {
    draggedEventRef.current = null;
    setDraggedEvent(null);
    setDragOverDateStr(null);
  }, []);

  const handleDragOverCell = useCallback(
    (e: React.DragEvent, dateStr: string) => {
      if (!isAdmin || !draggedEventRef.current) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      setDragOverDateStr((prev) => (prev === dateStr ? prev : dateStr));
    },
    [isAdmin]
  );

  const handleDragLeaveCell = useCallback((dateStr: string) => {
    setDragOverDateStr((prev) => (prev === dateStr ? null : prev));
  }, []);

  const handleDropOnCell = useCallback(
    (e: React.DragEvent, dateStr: string) => {
      e.preventDefault();
      setDragOverDateStr(null);
      const moving = draggedEventRef.current;
      draggedEventRef.current = null;
      setDraggedEvent(null);
      if (!isAdmin || !moving) {
        return;
      }
      handleMoveEvent(moving, dateStr);
    },
    [handleMoveEvent, isAdmin]
  );

  return {
    optimisticEvents,
    optimisticAbsences,
    draggedEvent,
    dragOverDateStr,
    handleDeleteAbsence,
    handleDeleteEvent,
    handleToggleEvent,
    handleDragStartEvent,
    handleDragEndEvent,
    handleDragOverCell,
    handleDragLeaveCell,
    handleDropOnCell,
  };
}
