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
        activeTab={activeTab}
        onTabChange={setActiveTab}
        upcomingCount={upcomingEvents.length}
        isAdmin={isAdmin}
        isLoading={isSwitchingAccount}
        totalAbsenceHours={totalAbsenceHours}
        onOpenMyAbsences={() => setIsMyAbsencesOpen(true)}
        onOpenAddAbsence={() => setIsAddAbsenceOpen(true)}
      />

      {activeTab === 'horario' ? (
        <main className="w-full max-w-[1440px] grid grid-cols-1 lg:grid-cols-[360px_1fr] xl:grid-cols-[385px_1fr] gap-5 lg:gap-6 items-start">
          <div className="order-2 lg:order-1 min-w-0 lg:border-r lg:border-[var(--rule-medium)] lg:pr-6">
            <SummaryCards
              modules={SUBJECT_MODULES}
              activeFilter={activeFilter}
              onSelectCategory={handleSelectCategory}
              absenceStats={absenceStatsMap}
              onOpenMyAbsences={() => setIsMyAbsencesOpen(true)}
              isLoading={isSwitchingAccount}
            />
          </div>

          <div className="order-1 lg:order-2 flex flex-col gap-3.5 min-w-0">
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

            <UpcomingEventsWidget
              events={upcomingEvents}
              allEvents={allEvents}
              activeFilter={activeFilter}
              onOpenCalendar={() => setActiveTab('calendario')}
              onRefresh={loadData}
              isAdmin={isAdmin}
              isLoading={isSwitchingAccount}
            />
          </div>
        </main>
      ) : (
        <main className="w-full max-w-[1440px]">
          <CalendarMonthView
            events={allEvents}
            activeSubjectFilter={activeFilter}
            onSelectSubjectFilter={handleSelectCategory}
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
        defaultSubjectId={activeFilter !== 'all' ? activeFilter : undefined}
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
