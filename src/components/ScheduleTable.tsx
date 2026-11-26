import React, { memo } from 'react';
import { TimeSlot, SubjectId } from '@/types/schedule';
import { ModuleAbsenceStats } from '@/types/absence';
import { SUBJECT_MAP } from '@/data/scheduleData';

interface ScheduleTableProps {
  slots: TimeSlot[];
  activeFilter: 'all' | SubjectId;
  onSelectCategory: (categoryId: 'all' | SubjectId) => void;
  absenceStats?: Record<SubjectId, ModuleAbsenceStats>;
}

const DAYS: {
  key: 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday';
  label: string;
  dayIndex: number;
}[] = [
  { key: 'monday', label: 'Lunes', dayIndex: 1 },
  { key: 'tuesday', label: 'Martes', dayIndex: 2 },
  { key: 'wednesday', label: 'Miércoles', dayIndex: 3 },
  { key: 'thursday', label: 'Jueves', dayIndex: 4 },
  { key: 'friday', label: 'Viernes', dayIndex: 5 },
];

function ScheduleTableComponent({
  slots,
  activeFilter,
  onSelectCategory,
  absenceStats,
}: ScheduleTableProps) {
  const todayDayIndex = new Date().getDay();
  const hasFilter = activeFilter !== 'all';

  return (
    <div className="w-full bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[4px] overflow-hidden">
      <div className="w-full overflow-x-auto">
        <table className="w-full border-collapse min-w-[740px]">
          <thead>
            <tr className="bg-[var(--bg-inset)] border-b border-[var(--rule-medium)]">
              <th className="w-[106px] px-3 py-2.5 text-left font-mono-tabular text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)] border-r border-[var(--rule-medium)]">
                Tramo
              </th>
              {DAYS.map((day) => {
                const isToday = todayDayIndex === day.dayIndex;
                return (
                  <th
                    key={day.key}
                    className={`px-3 py-2.5 text-left font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.08em] border-r last:border-r-0 border-[var(--rule-hairline)] ${
                      isToday
                        ? 'bg-[var(--sig-active-soft)] text-[var(--sig-active)] shadow-[inset_0_-2px_0_var(--sig-active)]'
                        : 'text-[var(--ink-secondary)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span>{day.label}</span>
                      {isToday && (
                        <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded-[2px] bg-[var(--sig-active)] text-[#05140e]">
                          HOY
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
              if (slot.type === 'break') {
                return (
                  <tr
                    key={`break-${index}`}
                    className="border-b border-[var(--rule-hairline)]"
                  >
                    <td className="px-3 py-1.5 bg-[var(--bg-inset)] border-r border-[var(--rule-medium)]">
                      <div className="font-mono-tabular text-[10px] text-[var(--ink-muted)] leading-tight flex items-center justify-between gap-1">
                        <span className="font-semibold">{slot.period}</span>
                        <span>{slot.time}</span>
                      </div>
                    </td>
                    <td
                      colSpan={5}
                      className="recreo-stripes px-3.5 py-1.5 font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[var(--ink-muted)]"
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
                  <td className="px-3 py-2 bg-[var(--bg-inset)] border-r border-[var(--rule-medium)] align-middle">
                    <div className="font-mono-tabular leading-tight">
                      <div className="text-[11px] font-bold text-[var(--ink-primary)]">
                        {slot.period}
                      </div>
                      <div className="text-[10px] text-[var(--ink-muted)] mt-0.5">
                        {slot.time}
                      </div>
                    </div>
                  </td>

                  {DAYS.map((day) => {
                    const item = slot.classes[day.key];
                    const mod = SUBJECT_MAP[item.subjectId];
                    const isSelected = activeFilter === item.subjectId;
                    const isDimmed = hasFilter && !isSelected;
                    const isToday = todayDayIndex === day.dayIndex;
                    const stat = absenceStats ? absenceStats[item.subjectId] : undefined;
                    const hasWarning = stat && stat.status === 'warning';
                    const hasDanger = stat && stat.status === 'danger';

                    return (
                      <td
                        key={day.key}
                        className={`p-0 border-r last:border-r-0 border-[var(--rule-hairline)] align-stretch ${
                          isToday && !isSelected ? 'bg-[var(--sig-active-soft)]' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onSelectCategory(isSelected ? 'all' : item.subjectId)
                          }
                          className={`
                            w-full h-full min-h-[64px] px-3 py-2 text-left flex flex-col justify-between gap-1.5 transition-all duration-150 cursor-pointer select-none
                            ${
                              isSelected
                                ? 'bg-[var(--sig-active-bg)] ring-1 ring-inset ring-[var(--sig-active)]'
                                : 'hover:bg-[var(--bg-elevated)]'
                            }
                            ${isDimmed ? 'opacity-25' : 'opacity-100'}
                          `}
                        >
                          {/* Nombre de la asignatura protagonista */}
                          <span
                            className={`text-[13px] font-semibold leading-snug ${
                              isSelected ? 'text-[var(--sig-active)]' : 'text-[var(--ink-primary)]'
                            }`}
                          >
                            {item.title}
                          </span>

                          {/* Código discreto + señal de riesgo si existe */}
                          <div className="flex items-center justify-between gap-2 w-full">
                            <span
                              className={`font-mono-tabular text-[10px] font-medium tracking-[0.04em] ${
                                isSelected ? 'text-[var(--sig-active)]' : 'text-[var(--ink-muted)]'
                              }`}
                            >
                              {mod.code}
                            </span>

                            {(hasDanger || hasWarning) && (
                              <span
                                title={
                                  hasDanger
                                    ? 'Módulo cerca del límite del 12% o superado'
                                    : 'Módulo en aviso de faltas'
                                }
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  hasDanger
                                    ? 'bg-[var(--sig-danger)] shadow-[0_0_0_3px_rgba(248,113,113,0.2)]'
                                    : 'bg-[var(--sig-warn)]'
                                }`}
                              />
                            )}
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
