'use client';

import React, { memo, useEffect, useMemo, useState } from 'react';
import { TimeSlot, SubjectId } from '@/types/schedule';
import { ModuleAbsenceStats } from '@/types/absence';
import { SUBJECT_MAP } from '@/data/scheduleData';

interface ScheduleTableProps {
  slots: TimeSlot[];
  activeFilter: 'all' | SubjectId;
  onSelectCategory: (categoryId: 'all' | SubjectId) => void;
  absenceStats?: Record<SubjectId, ModuleAbsenceStats>;
}

type DayKey = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday';

const DAYS: {
  key: DayKey;
  label: string;
  shortLabel: string;
  dayIndex: number;
}[] = [
  { key: 'monday', label: 'Lunes', shortLabel: 'Lun', dayIndex: 1 },
  { key: 'tuesday', label: 'Martes', shortLabel: 'Mar', dayIndex: 2 },
  { key: 'wednesday', label: 'Miércoles', shortLabel: 'Mié', dayIndex: 3 },
  { key: 'thursday', label: 'Jueves', shortLabel: 'Jue', dayIndex: 4 },
  { key: 'friday', label: 'Viernes', shortLabel: 'Vie', dayIndex: 5 },
];

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function parseTimeRange(timeRange: string): { start: number; end: number } | null {
  const parts = timeRange.split('–');
  if (parts.length !== 2) return null;
  return {
    start: parseMinutes(parts[0].trim()),
    end: parseMinutes(parts[1].trim()),
  };
}

function ScheduleTableComponent({
  slots,
  activeFilter,
  onSelectCategory,
  absenceStats,
}: ScheduleTableProps) {
  const [nowMeta, setNowMeta] = useState<{ dayIndex: number; minutes: number } | null>(null);
  const [mobileDay, setMobileDay] = useState<DayKey>('monday');

  useEffect(() => {
    const readNowMeta = () => {
      const d = new Date();
      return {
        dayIndex: d.getDay(),
        minutes: d.getHours() * 60 + d.getMinutes(),
      };
    };

    const initial = readNowMeta();
    setNowMeta(initial);
    const match = DAYS.find((day) => day.dayIndex === initial.dayIndex);
    if (match) setMobileDay(match.key);

    const id = window.setInterval(() => {
      setNowMeta(readNowMeta());
    }, 60000);
    return () => window.clearInterval(id);
  }, []);

  const { slotRanges, subjectDaysMap } = useMemo(() => {
    const ranges = slots.map((slot) => parseTimeRange(slot.time));
    const daysBySubject = new Map<SubjectId, Set<DayKey>>();

    for (const slot of slots) {
      if (slot.type !== 'class') continue;
      for (const day of DAYS) {
        const subjectId = slot.classes[day.key].subjectId;
        let set = daysBySubject.get(subjectId);
        if (!set) {
          set = new Set<DayKey>();
          daysBySubject.set(subjectId, set);
        }
        set.add(day.key);
      }
    }

    return { slotRanges: ranges, subjectDaysMap: daysBySubject };
  }, [slots]);

  const hasFilter = activeFilter !== 'all';
  const filteredSubjectDays = hasFilter ? subjectDaysMap.get(activeFilter) : undefined;

  return (
    <div className="w-full bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[2px] overflow-hidden">
      <div
        role="tablist"
        aria-label="Día de la semana en móvil"
        className="md:hidden grid grid-cols-5 bg-[var(--bg-inset)] border-b border-[var(--rule-medium)] divide-x divide-[var(--rule-hairline)]"
      >
        {DAYS.map((day) => {
          const isMobileActive = mobileDay === day.key;
          const isToday = nowMeta?.dayIndex === day.dayIndex;
          const hasFilteredClass = Boolean(filteredSubjectDays?.has(day.key));

          return (
            <button
              key={day.key}
              type="button"
              role="tab"
              aria-selected={isMobileActive}
              onClick={() => setMobileDay(day.key)}
              className={`py-2 px-1 text-center text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1 ${
                isMobileActive
                  ? 'bg-[var(--bg-panel)] text-[var(--sig-active)] shadow-[inset_0_-2px_0_var(--sig-active)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <span>{day.shortLabel}</span>
              {isToday && (
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--sig-active)]" aria-label="Hoy" />
              )}
              {hasFilteredClass && !isToday && (
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--sig-warn)]" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      <div className="w-full overflow-x-auto">
        <table className="w-full border-collapse md:min-w-[740px]">
          <thead>
            <tr className="bg-[var(--bg-inset)] border-b border-[var(--rule-medium)]">
              <th className="w-[104px] md:w-[114px] px-3 py-2 md:py-2.5 text-left font-mono-tabular text-xs font-semibold text-[var(--ink-muted)] border-r border-[var(--rule-medium)]">
                Horario
              </th>
              {DAYS.map((day) => {
                const isToday = nowMeta?.dayIndex === day.dayIndex;
                const isMobileVisible = mobileDay === day.key;
                return (
                  <th
                    key={day.key}
                    className={`${
                      isMobileVisible ? 'table-cell' : 'hidden md:table-cell'
                    } px-3 py-2 md:py-2.5 text-left text-xs font-bold tracking-[0.02em] border-r last:border-r-0 border-[var(--rule-hairline)] ${
                      isToday
                        ? 'bg-[var(--sig-active-soft)] text-[var(--sig-active)] shadow-[inset_0_2px_0_var(--sig-active)]'
                        : 'text-[var(--ink-primary)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span>{day.label}</span>
                      {isToday && (
                        <span className="font-mono-tabular text-[11px] font-bold text-[var(--sig-active)]">
                          Hoy
                        </span>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {slots.map((slot, index) => {
              const range = slotRanges[index];
              const isCurrentSlot =
                nowMeta !== null &&
                nowMeta.dayIndex >= 1 &&
                nowMeta.dayIndex <= 5 &&
                range !== null &&
                nowMeta.minutes >= range.start &&
                nowMeta.minutes < range.end;

              if (slot.type === 'break') {
                return (
                  <tr
                    key={`break-${index}`}
                    className="border-b border-[var(--rule-hairline)] bg-[var(--bg-break)]"
                  >
                    <td className="px-3 py-1.5 border-r border-[var(--rule-medium)] font-mono-tabular text-[11.5px] text-[var(--ink-muted)] whitespace-nowrap">
                      {slot.time}
                    </td>
                    <td
                      colSpan={5}
                      className={`px-3.5 py-1.5 text-xs font-medium tracking-[0.04em] ${
                        isCurrentSlot ? 'text-[var(--sig-active)]' : 'text-[var(--ink-secondary)]'
                      }`}
                    >
                      {slot.label}
                    </td>
                  </tr>
                );
              }

              return (
                <tr
                  key={`class-${index}`}
                  className="border-b last:border-b-0 border-[var(--rule-hairline)]"
                >
                  <td
                    className={`px-3 py-2 md:py-2.5 border-r border-[var(--rule-medium)] align-middle ${
                      isCurrentSlot ? 'bg-[var(--sig-active-soft)]' : 'bg-[var(--bg-inset)]'
                    }`}
                  >
                    <div className="font-mono-tabular leading-snug">
                      <div
                        className={`text-xs font-bold ${
                          isCurrentSlot ? 'text-[var(--sig-active)]' : 'text-[var(--ink-primary)]'
                        }`}
                      >
                        {slot.period}
                      </div>
                      <div className="text-[11px] md:text-[11.5px] text-[var(--ink-muted)] mt-0.5 whitespace-nowrap">
                        {slot.time}
                      </div>
                    </div>
                  </td>

                  {DAYS.map((day) => {
                    const item = slot.classes[day.key];
                    const mod = SUBJECT_MAP[item.subjectId];
                    const isSelected = activeFilter === item.subjectId;
                    const isDimmed = hasFilter && !isSelected;
                    const isToday = nowMeta?.dayIndex === day.dayIndex;
                    const isNowCell = isToday && isCurrentSlot;
                    const isMobileVisible = mobileDay === day.key;
                    const stat = absenceStats ? absenceStats[item.subjectId] : undefined;
                    const hasWarning = stat && stat.status === 'warning';
                    const hasDanger = stat && stat.status === 'danger';
                    const hasAbsences = stat && stat.totalAbsenceHours > 0;

                    const rightMeta =
                      hasAbsences && stat
                        ? stat.isLimitExceeded
                          ? 'Sin margen'
                          : `${Number(stat.remainingHours.toFixed(1))
                              .toString()
                              .replace('.', ',')}h lib.`
                        : mod.tableBadge;

                    return (
                      <td
                        key={day.key}
                        className={`${
                          isMobileVisible ? 'table-cell' : 'hidden md:table-cell'
                        } p-0 border-r last:border-r-0 border-[var(--rule-hairline)] align-stretch ${
                          isToday && !isSelected ? 'bg-[var(--sig-active-soft)]' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onSelectCategory(isSelected ? 'all' : item.subjectId)
                          }
                          aria-pressed={isSelected}
                          className={`w-full h-full min-h-[54px] md:min-h-[68px] px-3 py-2 md:py-2.5 text-left flex flex-col justify-between gap-1 md:gap-1.5 transition-colors duration-100 cursor-pointer select-none ${
                            isSelected
                              ? 'bg-[var(--sig-active-bg)] shadow-[inset_0_0_0_1.5px_var(--sig-active)]'
                              : isNowCell
                              ? 'bg-[var(--bg-elevated)] shadow-[inset_0_0_0_1px_var(--rule-strong)]'
                              : 'hover:bg-[var(--bg-elevated)]'
                          } ${isDimmed ? 'opacity-25 hover:opacity-65' : 'opacity-100'}`}
                        >
                          <span
                            className={`text-[13px] md:text-[13.5px] font-semibold leading-snug ${
                              isSelected ? 'text-[var(--sig-active)]' : 'text-[var(--ink-primary)]'
                            }`}
                          >
                            {item.title}
                          </span>

                          <div className="flex items-center justify-between gap-2 w-full">
                            <span
                              className={`font-mono-tabular text-[11.5px] font-semibold ${
                                isSelected ? 'text-[var(--sig-active)]' : 'text-[var(--ink-secondary)]'
                              }`}
                            >
                              {mod.code}
                            </span>

                            <span
                              className={`inline-flex items-center gap-1.5 font-mono-tabular text-[11.5px] ${
                                hasDanger
                                  ? 'text-[var(--sig-danger)] font-bold'
                                  : hasWarning
                                  ? 'text-[var(--sig-warn)] font-bold'
                                  : 'text-[var(--ink-muted)]'
                              }`}
                            >
                              {(hasDanger || hasWarning) && (
                                <span
                                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                    hasDanger ? 'bg-[var(--sig-danger)]' : 'bg-[var(--sig-warn)]'
                                  }`}
                                  aria-hidden="true"
                                />
                              )}
                              <span>{rightMeta}</span>
                            </span>
                          </div>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default memo(ScheduleTableComponent);
