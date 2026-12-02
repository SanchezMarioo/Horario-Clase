'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import dynamic from 'next/dynamic';
import Header from '@/components/Header';
import SummaryCards from '@/components/SummaryCards';
import FilterBar from '@/components/FilterBar';
import ScheduleTable from '@/components/ScheduleTable';
import FooterStats from '@/components/FooterStats';
import UpcomingEventsWidget from '@/components/calendar/UpcomingEventsWidget';
import {
  SUBJECT_MODULES,
  SCHEDULE_TIME_SLOTS,
  FILTER_ITEMS,
} from '@/data/scheduleData';
import { SubjectId } from '@/types/schedule';
import { AbsenceRecord, ModuleAbsenceStats } from '@/types/absence';
import { AcademicEvent } from '@/types/calendar';
import type { HomeDashboardData } from '@/lib/homeData';
import { EMPTY_STATS_MAP } from '@/lib/absenceStats';
import { computeUpcomingEvents } from '@/lib/calendarUtils';
import { getMyHomeStateAction } from '@/app/actions/home';
import { getEventsAction } from '@/app/actions/calendar';
import { useAuth } from '@clerk/nextjs';

const loadCalendarMonthView = () => import('@/components/calendar/CalendarMonthView');
const loadAddAbsenceModal = () => import('@/components/absences/AddAbsenceModal');
const loadMyAbsencesModal = () => import('@/components/absences/MyAbsencesModal');

const CalendarMonthView = dynamic(loadCalendarMonthView, {
  loading: () => (
    <div className="w-full py-10 text-center font-mono-tabular text-xs text-[var(--ink-muted)]">
      Cargando calendario académico...
    </div>
  ),
});

const AddAbsenceModal = dynamic(loadAddAbsenceModal);

const MyAbsencesModal = dynamic(loadMyAbsencesModal);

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
  const [absences, setAbsences] = useState<AbsenceRecord[]>(initialData.absences);
  const [allEvents, setAllEvents] = useState<AcademicEvent[]>(initialData.allEvents);
  const [isAdmin, setIsAdmin] = useState<boolean>(initialData.isAdmin);
  const [syncedUserId, setSyncedUserId] = useState<string | null>(initialData.userId);
  const [isSyncingAccount, setIsSyncingAccount] = useState<boolean>(false);
  const [authTimedOut, setAuthTimedOut] = useState<boolean>(false);
  const [isMyAbsencesOpen, setIsMyAbsencesOpen] = useState<boolean>(false);
  const [isAddAbsenceOpen, setIsAddAbsenceOpen] = useState<boolean>(false);
  const [addAbsenceDefaultDate, setAddAbsenceDefaultDate] = useState<string | undefined>(undefined);

  const upcomingEvents = useMemo(
    () => computeUpcomingEvents(allEvents, 3),
    [allEvents]
  );

  // Protege el skeleton si Clerk JS queda bloqueado o tarda demasiado en red lenta
  useEffect(() => {
    if (isLoaded) {
      setAuthTimedOut(false);
      return;
    }
    const timer = setTimeout(() => {
      setAuthTimedOut(true);
    }, 4500);
    return () => clearTimeout(timer);
  }, [isLoaded]);

  useEffect(() => {
    setAllEvents(initialData.allEvents);
    if (initialData.userId !== null) {
      setAbsenceStatsMap(initialData.statsMap);
      setAbsences(initialData.absences);
      setIsAdmin(initialData.isAdmin);
      setSyncedUserId(initialData.userId);
    }
  }, [initialData]);

  const refreshPersonalState = useCallback(async () => {
    try {
      const res = await getMyHomeStateAction();
      if (res.success && res.data) {
        setAbsenceStatsMap(res.data.statsMap);
        setAbsences(res.data.absences);
        setIsAdmin(res.data.isAdmin);
      }
    } catch (err) {
      console.error('Error al actualizar faltas y estadísticas:', err);
    }
  }, []);

  const refreshEvents = useCallback(async () => {
    try {
      const res = await getEventsAction();
      if (res.success && res.data) {
        setAllEvents(res.data);
      }
    } catch (err) {
      console.error('Error al actualizar eventos:', err);
    }
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    const targetUserId = userId ?? null;
    if (targetUserId === syncedUserId) return;

    if (!targetUserId) {
      setAbsenceStatsMap(EMPTY_STATS_MAP);
      setAbsences([]);
      setIsAdmin(false);
      setSyncedUserId(null);
      return;
    }

    let cancelled = false;
    setAbsenceStatsMap(EMPTY_STATS_MAP);
    setAbsences([]);
    setIsSyncingAccount(true);

    (async () => {
      try {
        const res = await getMyHomeStateAction();
        if (cancelled) return;
        if (res.success && res.data) {
          setAbsenceStatsMap(res.data.statsMap);
          setAbsences(res.data.absences);
          setIsAdmin(res.data.isAdmin);
          setSyncedUserId(res.data.userId ?? targetUserId);
        } else {
          setSyncedUserId(targetUserId);
        }
      } catch (err) {
        console.error('Error al sincronizar sesión:', err);
        if (!cancelled) {
          setSyncedUserId(targetUserId);
        }
      } finally {
        if (!cancelled) {
          setIsSyncingAccount(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isLoaded, userId, syncedUserId]);

  const authReady = isLoaded || authTimedOut;
  const normalizedUserId = isLoaded ? (userId ?? null) : null;
  const needsUserSync = isLoaded && normalizedUserId !== syncedUserId;
  const isPersonalLoading = !authReady || needsUserSync || isSyncingAccount;

  const preloadCalendar = useCallback(() => {
    void loadCalendarMonthView();
  }, []);

  const preloadMyAbsences = useCallback(() => {
    void loadMyAbsencesModal();
  }, []);

  const preloadAddAbsence = useCallback(() => {
    void loadAddAbsenceModal();
  }, []);

  useEffect(() => {
    const preloadDeferredChunks = () => {
      void loadCalendarMonthView();
      void loadMyAbsencesModal();
      void loadAddAbsenceModal();
    };

    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const idleId = window.requestIdleCallback(preloadDeferredChunks, { timeout: 1200 });
      return () => window.cancelIdleCallback(idleId);
    }

    const timer = setTimeout(preloadDeferredChunks, 600);
    return () => clearTimeout(timer);
  }, []);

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

  const totalAbsenceHours = useMemo(
    () => Object.values(absenceStatsMap).reduce((sum, s) => sum + s.totalAbsenceHours, 0),
    [absenceStatsMap]
  );

  return (
    <div className="w-full flex flex-col items-center">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        upcomingCount={upcomingEvents.length}
        isAdmin={isAdmin}
        isLoading={isPersonalLoading}
        authTimedOut={authTimedOut}
        totalAbsenceHours={totalAbsenceHours}
        onOpenMyAbsences={() => setIsMyAbsencesOpen(true)}
        onOpenAddAbsence={() => {
          setAddAbsenceDefaultDate(undefined);
          setIsAddAbsenceOpen(true);
        }}
        onPreloadCalendar={preloadCalendar}
        onPreloadMyAbsences={preloadMyAbsences}
        onPreloadAddAbsence={preloadAddAbsence}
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
              isLoading={isPersonalLoading}
              authTimedOut={authTimedOut}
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
              onRefresh={refreshEvents}
              isAdmin={isAdmin}
              isLoading={false}
            />
          </div>
        </main>
      ) : (
        <main className="w-full max-w-[1440px]">
          <CalendarMonthView
            events={allEvents}
            absences={absences}
            activeSubjectFilter={activeFilter}
            onSelectSubjectFilter={handleSelectCategory}
            onRefresh={refreshEvents}
            onAbsenceChanged={refreshPersonalState}
            onOpenAddAbsence={(dateStr) => {
              setAddAbsenceDefaultDate(dateStr);
              setIsAddAbsenceOpen(true);
            }}
            isAdmin={isAdmin}
            isSignedIn={Boolean(userId)}
            isLoading={false}
            isAbsencesLoading={isPersonalLoading}
          />
        </main>
      )}

      <FooterStats />

      {isAddAbsenceOpen && (
        <AddAbsenceModal
          isOpen={isAddAbsenceOpen}
          onClose={() => {
            setIsAddAbsenceOpen(false);
            setAddAbsenceDefaultDate(undefined);
          }}
          onAbsenceAdded={refreshPersonalState}
          defaultSubjectId={activeFilter !== 'all' ? activeFilter : undefined}
          defaultDate={addAbsenceDefaultDate}
        />
      )}

      {isMyAbsencesOpen && (
        <MyAbsencesModal
          isOpen={isMyAbsencesOpen}
          onClose={() => setIsMyAbsencesOpen(false)}
          onOpenAddModal={() => {
            setAddAbsenceDefaultDate(undefined);
            setIsAddAbsenceOpen(true);
          }}
          onAbsenceDeleted={refreshPersonalState}
        />
      )}
    </div>
  );
}
