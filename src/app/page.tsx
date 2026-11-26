'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Header from '@/components/Header';
import SummaryCards from '@/components/SummaryCards';
import FilterBar from '@/components/FilterBar';
import ScheduleTable from '@/components/ScheduleTable';
import FooterStats from '@/components/FooterStats';
import UpcomingEventsWidget from '@/components/calendar/UpcomingEventsWidget';
import CalendarMonthView from '@/components/calendar/CalendarMonthView';
import {
  SUBJECT_MODULES,
  SCHEDULE_TIME_SLOTS,
  FILTER_ITEMS,
} from '@/data/scheduleData';
import { SubjectId } from '@/types/schedule';
import { ModuleAbsenceStats } from '@/types/absence';
import { AcademicEvent } from '@/types/calendar';
import { getPublicStatsAction } from '@/app/actions/absences';
import { getEventsAction, getUpcomingEventsAction } from '@/app/actions/calendar';
import { checkIsAdminAction } from '@/app/actions/admins';
import { Calendar, Table2 } from 'lucide-react';
import { useAuth } from '@clerk/nextjs';
import AddAbsenceModal from '@/components/absences/AddAbsenceModal';
import MyAbsencesModal from '@/components/absences/MyAbsencesModal';

export default function SchedulePage() {
  const { userId, isLoaded } = useAuth();
  const [activeTab, setActiveTab] = useState<'horario' | 'calendario'>('horario');
  const [activeFilter, setActiveFilter] = useState<'all' | SubjectId>('all');
  const [absenceStatsMap, setAbsenceStatsMap] = useState<
    Record<SubjectId, ModuleAbsenceStats> | undefined
  >(undefined);
  const [allEvents, setAllEvents] = useState<AcademicEvent[]>([]);
  const [upcomingEvents, setUpcomingEvents] = useState<AcademicEvent[]>([]);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [isLoadingData, setIsLoadingData] = useState<boolean>(true);
  const [isMyAbsencesOpen, setIsMyAbsencesOpen] = useState<boolean>(false);
  const [isAddAbsenceOpen, setIsAddAbsenceOpen] = useState<boolean>(false);

  const loadData = useCallback(async () => {
    try {
      const [absRes, upRes, allRes, adminCheck] = await Promise.all([
        getPublicStatsAction(),
        getUpcomingEventsAction(6),
        getEventsAction(),
        checkIsAdminAction(),
      ]);

      if (absRes.success && absRes.data) {
        const mapping = absRes.data.reduce((acc, stat) => {
          acc[stat.subjectId] = stat;
          return acc;
        }, {} as Record<SubjectId, ModuleAbsenceStats>);
        setAbsenceStatsMap(mapping);
      }

      if (upRes.success && upRes.data) {
        setUpcomingEvents(upRes.data);
      }

      if (allRes.success && allRes.data) {
        setAllEvents(allRes.data);
      }

      setIsAdmin(adminCheck.isAdmin);
    } catch (err) {
      console.error('Error al cargar los datos de inicio:', err);
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    loadData();
  }, [isLoaded, loadData, userId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activeFilter !== 'all') {
        setActiveFilter('all');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeFilter]);

  const handleSelectCategory = useCallback((categoryId: 'all' | SubjectId) => {
    setActiveFilter(categoryId);
  }, []);

  const totalAbsenceHours = absenceStatsMap
    ? Object.values(absenceStatsMap).reduce((sum, s) => sum + s.totalAbsenceHours, 0)
    : 0;

  return (
    <div className="w-full flex flex-col items-center">
      <Header
        isAdmin={isAdmin}
        isLoading={isLoadingData}
        totalAbsenceHours={totalAbsenceHours}
        onOpenMyAbsences={() => setIsMyAbsencesOpen(true)}
        onOpenAddAbsence={() => setIsAddAbsenceOpen(true)}
      />

      {/* Selector de vista principal */}
      <div className="w-full max-w-[1480px] mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div
          className="inline-flex bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[4px] p-1 gap-1"
          role="tablist"
          aria-label="Vistas principales"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'horario'}
            onClick={() => setActiveTab('horario')}
            className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-[2px] text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'horario'
                ? 'bg-[var(--sig-active-bg)] text-[var(--sig-active)] border border-[rgba(52,211,153,0.45)]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-transparent'
            }`}
          >
            <Table2 size={14} />
            <span>Horario Semanal</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'calendario'}
            onClick={() => setActiveTab('calendario')}
            className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-[2px] text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'calendario'
                ? 'bg-[var(--sig-active-bg)] text-[var(--sig-active)] border border-[rgba(52,211,153,0.45)]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-transparent'
            }`}
          >
            <Calendar size={14} />
            <span>Calendario de Exámenes y Tareas</span>
            {upcomingEvents.length > 0 && (
              <span className="font-mono-tabular text-[10px] px-1.5 py-0.2 rounded-[2px] bg-[var(--sig-event-bg)] text-[var(--sig-event)] border border-[rgba(251,191,36,0.35)]">
                {upcomingEvents.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {activeTab === 'horario' ? (
        <main className="w-full max-w-[1480px] grid grid-cols-1 lg:grid-cols-[410px_1fr] xl:grid-cols-[460px_1fr] gap-4 items-start">
          {/* Columna izquierda: Consola compacta del 12% en 2 columnas */}
          <SummaryCards
            modules={SUBJECT_MODULES}
            activeFilter={activeFilter}
            onSelectCategory={handleSelectCategory}
            absenceStats={absenceStatsMap}
            onOpenMyAbsences={() => setIsMyAbsencesOpen(true)}
            isLoading={isLoadingData}
          />

          {/* Columna derecha: Agenda + Filtros + Horario */}
          <div className="flex flex-col gap-2.5 min-w-0">
            <UpcomingEventsWidget
              events={upcomingEvents}
              onRefresh={loadData}
              isAdmin={isAdmin}
              isLoading={isLoadingData}
            />

            <FilterBar
              filters={FILTER_ITEMS}
              activeFilter={activeFilter}
              onSelectCategory={handleSelectCategory}
              absenceStats={absenceStatsMap}
            />

            <ScheduleTable
              slots={SCHEDULE_TIME_SLOTS}
              activeFilter={activeFilter}
              onSelectCategory={handleSelectCategory}
              absenceStats={absenceStatsMap}
            />
          </div>
        </main>
      ) : (
        <main className="w-full max-w-[1480px]">
          <CalendarMonthView
            events={allEvents}
            onRefresh={loadData}
            isAdmin={isAdmin}
            isLoading={isLoadingData}
          />
        </main>
      )}

      <FooterStats />

      <AddAbsenceModal
        isOpen={isAddAbsenceOpen}
        onClose={() => setIsAddAbsenceOpen(false)}
        onAbsenceAdded={loadData}
      />

      <MyAbsencesModal
        isOpen={isMyAbsencesOpen}
        onClose={() => setIsMyAbsencesOpen(false)}
        onOpenAddModal={() => setIsAddAbsenceOpen(true)}
        onAbsenceDeleted={loadData}
      />
    </div>
  );
}
