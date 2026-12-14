'use client';

import React from 'react';
import type { SubjectId } from '@/types/schedule';
import ModalDialog from '@/components/ui/ModalDialog';
import { CalendarSyncExplorer } from '@/components/calendar/CalendarSyncGuide';

interface CalendarSubscribeModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultSubject?: 'all' | SubjectId;
}

export default function CalendarSubscribeModal({
  isOpen,
  onClose,
  defaultSubject = 'all',
}: CalendarSubscribeModalProps) {
  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      title="Suscribirse al calendario (iPhone / Android / Outlook)"
      subtitle="Elige qué quieres incluir y sigue los pasos según tu móvil."
      titleId="modal-subscribe-calendar-title"
      maxWidthClass="max-w-2xl"
    >
      <div className="p-5 overflow-y-auto">
        <CalendarSyncExplorer compact defaultSubject={defaultSubject} />
      </div>
    </ModalDialog>
  );
}
