'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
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
import { HomeDashboardData } from '@/lib/homeData';
import { getHomeDashboardAction } from '@/app/actions/home';
import { Calendar, Table2 } from 'lucide-react';
import { useAuth } from '@clerk/nextjs';
import AddAbsenceModal from '@/components/absences/AddAbsenceModal';
import MyAbsencesModal from '@/components/absences/MyAbsencesModal';

interface ScheduleClientProps {
  initialData: HomeDashboardData;
}

export default function ScheduleClient({ initialData }: ScheduleClientProps) {
  const { userId, isLoaded } = useAuth();
  const [activeTab, setActiveTab] = useState<'horario' | 'calendario'>('horario');
  const [activeFilter, setActiveFilter] = useState<'all' | SubjectId>('all');
  const [absenceStatsMap, setAbsenceStatsMap] = useState<
    Record<SubjectId, ModuleAbsenceStats>
  >(initialData.statsMap);
  const [allEvents, setAllEvents] = useState<AcademicEvent[]>(initialData.allEvents);
  const [upcomingEvents, setUpcomingEvents] = useState<AcademicEvent[]>(
    initialData.upcomingEvents
  );
  const [isAdmin, setIsAdmin] = useState<boolean>(initialData.isAdmin);
  const [isSwitchingAccount, setIsSwitchingAccount] = useState<boolean>(false);
  const [isMyAbsencesOpen, setIsMyAbsencesOpen] = useState<boolean>(false);
  const [isAddAbsenceOpen, setIsAddAbsenceOpen] = useState<boolean>(false);

  const lastUserIdRef = useRef<string | null>(initialData.userId);

  // Sincronizar estado si Next.js entrega nuevos props SSR al volver desde /admin
  useEffect(() => {
    setAbsenceStatsMap(initialData.statsMap);
    setUpcomingEvents(initialData.upcomingEvents);
    setAllEvents(initialData.allEvents);
    setIsAdmin(initialData.isAdmin);
    lastUserIdRef.current = initialData.userId;
  }, [initialData]);

  const loadData = useCallback(async (showSkeleton = false) => {
    if (showSkeleton) setIsSwitchingAccount(true);
    try {
      const res = await getHomeDashboardAction();
      if (res.success && res.data) {
        setAbsenceStatsMap(res.data.statsMap);
        setUpcomingEvents(res.data.upcomingEvents);
        setAllEvents(res.data.allEvents);
        setIsAdmin(res.data.isAdmin);
        lastUserIdRef.current = res.data.userId;
      }
    } catch (err) {
      console.error('Error al refrescar los datos:', err);
    } finally {
      if (showSkeleton) setIsSwitchingAccount(false);
    }
  }, []);

  // Solo mostrar skeletons si cambia de cuenta respecto al SSR inicial
  useEffect(() => {
    if (!isLoaded) return;
    const currentUserId = userId ?? null;
    if (currentUserId !== lastUserIdRef.current) {
      lastUserIdRef.current = currentUserId;
      loadData(true);
    }
  }, [isLoaded, userId, loadData]);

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

  const totalAbsenceHours = Object.values(absenceStatsMap).reduce(
    (sum, s) => sum + s.totalAbsenceHours,
    0
  );

  return (
    <div className="w-full flex flex-col items-center">
      <Header
        isAdmin={isAdmin}
        isLoading={isSwitchingAccount}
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
          <SummaryCards
            modules={SUBJECT_MODULES}
            activeFilter={activeFilter}
            onSelectCategory={handleSelectCategory}
            absenceStats={absenceStatsMap}
            onOpenMyAbsences={() => setIsMyAbsencesOpen(true)}
            isLoading={isSwitchingAccount}
          />

          <div className="flex flex-col gap-2.5 min-w-0">
            <UpcomingEventsWidget
              events={upcomingEvents}
              onRefresh={loadData}
              isAdmin={isAdmin}
              isLoading={isSwitchingAccount}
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
            isLoading={isSwitchingAccount}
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
