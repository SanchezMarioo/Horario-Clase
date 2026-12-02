'use client';

import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  MONTH_NAMES,
  WEEKDAY_INITIALS,
  buildMonthGrid,
  formatDisplayDate,
  getLocalTodayIso,
  parseIsoDate,
} from '@/lib/calendarUtils';

interface DatePickerProps {
  value: string;
  onChange: (dateStr: string) => void;
  id?: string;
}

export default function DatePicker({ value, onChange, id }: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const initialDate = useMemo(() => parseIsoDate(value), [value]);
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popoverWidth = 276;
    const popoverHeight = 296;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow >= popoverHeight || spaceBelow >= rect.top
        ? rect.bottom + 6
        : Math.max(8, rect.top - popoverHeight - 6);
    const left = Math.min(
      Math.max(8, rect.left),
      window.innerWidth - popoverWidth - 8
    );
    setCoords((prev) => (prev.top === top && prev.left === left ? prev : { top, left }));
  }, []);

  useEffect(() => {
    if (!open) return;

    const dt = parseIsoDate(value);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
    updatePosition();

    let rafId: number | null = null;
    const schedulePosition = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        updatePosition();
      });
    };

    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };

    window.addEventListener('resize', schedulePosition);
    window.addEventListener('scroll', schedulePosition, true);
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc, true);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', schedulePosition);
      window.removeEventListener('scroll', schedulePosition, true);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc, true);
    };
  }, [open, value, updatePosition]);

  const todayIso = getLocalTodayIso();
  const cells = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  const prevMonth = () => {
    const dt = new Date(viewYear, viewMonth - 1, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  };

  const nextMonth = () => {
    const dt = new Date(viewYear, viewMonth + 1, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  };

  const popover =
    open && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Selector de fecha"
            style={{ top: `${coords.top}px`, left: `${coords.left}px` }}
            onMouseDown={(e) => e.stopPropagation()}
            className="modal-panel-in fixed z-[10000] w-[276px] bg-[var(--bg-panel)] border border-[var(--rule-strong)] rounded-[2px] shadow-[0_12px_28px_rgba(26,25,22,0.16)] p-3"
          >
            <div className="flex items-center justify-between gap-1 mb-2.5">
              <button
                type="button"
                onClick={prevMonth}
                aria-label="Mes anterior"
                className="p-1 rounded-[2px] bg-[var(--bg-inset)] border border-[var(--rule-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--rule-strong)] cursor-pointer"
              >
                <ChevronLeft size={14} />
              </button>

              <span className="text-xs font-bold text-[var(--ink-primary)]">
                {MONTH_NAMES[viewMonth]}{' '}
                <span className="font-mono-tabular text-[var(--ink-muted)]">{viewYear}</span>
              </span>

              <button
                type="button"
                onClick={nextMonth}
                aria-label="Mes siguiente"
                className="p-1 rounded-[2px] bg-[var(--bg-inset)] border border-[var(--rule-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--rule-strong)] cursor-pointer"
              >
                <ChevronRight size={14} />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 mb-1">
              {WEEKDAY_INITIALS.map((w) => (
                <div
                  key={w}
                  className="text-center font-mono-tabular text-[11px] font-semibold text-[var(--ink-muted)] py-0.5"
                >
                  {w}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {cells.map((cell) => {
                const isSelected = cell.dateStr === value;
                const isToday = cell.dateStr === todayIso;

                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => {
                      onChange(cell.dateStr);
                      setOpen(false);
                    }}
                    className={`h-7 rounded-[2px] font-mono-tabular text-xs flex items-center justify-center transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--sig-active)] text-[var(--sig-active-ink)] font-bold'
                        : isToday
                        ? 'bg-[var(--sig-active-bg)] text-[var(--sig-active)] border border-[var(--sig-active)] font-bold'
                        : cell.isCurrentMonth
                        ? 'text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)]'
                        : 'text-[var(--ink-muted)] opacity-50 hover:opacity-80'
                    }`}
                  >
                    {cell.dayNumber}
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 pt-2 border-t border-[var(--rule-hairline)] flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  onChange(todayIso);
                  setOpen(false);
                }}
                className="font-mono-tabular text-[11px] font-semibold text-[var(--sig-active)] hover:underline cursor-pointer"
              >
                Ir a hoy
              </button>
              <span className="font-mono-tabular text-[11px] text-[var(--ink-muted)]">
                {value}
              </span>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div className="relative w-full">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={`w-full bg-[var(--bg-inset)] border rounded-[2px] px-3 py-2 text-xs font-mono-tabular text-[var(--ink-primary)] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
          open
            ? 'border-[var(--sig-active)]'
            : 'border-[var(--rule-medium)] hover:border-[var(--rule-strong)]'
        }`}
      >
        <span>{formatDisplayDate(value)}</span>
        <Calendar size={14} className="text-[var(--sig-active)] shrink-0" />
      </button>

      {popover}
    </div>
  );
}
