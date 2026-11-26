'use client';

import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';

interface DatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (dateStr: string) => void;
  id?: string;
}

const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

function toIsoDate(y: number, m: number, d: number): string {
  const dt = new Date(y, m, d);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

function parseIsoDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d);
}

function formatDisplayDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
}

export default function DatePicker({ value, onChange, id }: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const initialDate = useMemo(() => parseIsoDate(value), [value]);
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popoverWidth = 268;
    const popoverHeight = 290;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow >= popoverHeight || spaceBelow >= rect.top
        ? rect.bottom + 6
        : Math.max(8, rect.top - popoverHeight - 6);
    const left = Math.min(
      Math.max(8, rect.left),
      window.innerWidth - popoverWidth - 8
    );
    setCoords({ top, left });
  }, []);

  useEffect(() => {
    if (open) {
      const dt = parseIsoDate(value);
      setViewYear(dt.getFullYear());
      setViewMonth(dt.getMonth());
      updatePosition();
    }
  }, [open, value, updatePosition]);

  useEffect(() => {
    if (!open) return;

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

    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc, true);
    };
  }, [open, updatePosition]);

  const now = new Date();
  const todayIso = toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());

  const cells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const lastDay = new Date(viewYear, viewMonth + 1, 0);
    let startOffset = firstDay.getDay() - 1;
    if (startOffset === -1) startOffset = 6;

    const daysInMonth = lastDay.getDate();
    const prevLastDay = new Date(viewYear, viewMonth, 0).getDate();

    const list: { dateStr: string; day: number; inMonth: boolean }[] = [];

    for (let i = startOffset - 1; i >= 0; i--) {
      const d = prevLastDay - i;
      list.push({ dateStr: toIsoDate(viewYear, viewMonth - 1, d), day: d, inMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      list.push({ dateStr: toIsoDate(viewYear, viewMonth, d), day: d, inMonth: true });
    }
    const needed = list.length > 35 ? 42 : 35;
    const rem = needed - list.length;
    for (let d = 1; d <= rem; d++) {
      list.push({ dateStr: toIsoDate(viewYear, viewMonth + 1, d), day: d, inMonth: false });
    }
    return list;
  }, [viewYear, viewMonth]);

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
    open && mounted
      ? createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Selector de fecha"
            style={{ top: `${coords.top}px`, left: `${coords.left}px` }}
            onMouseDown={(e) => e.stopPropagation()}
            className="modal-panel-in fixed z-[10000] w-[268px] bg-[var(--bg-panel)] border border-[var(--rule-strong)] rounded-[4px] shadow-2xl p-3"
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

              <span className="font-display text-xs font-bold text-[var(--ink-primary)]">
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
              {WEEKDAYS.map((w) => (
                <div
                  key={w}
                  className="text-center font-mono-tabular text-[10px] font-semibold text-[var(--ink-muted)] py-0.5"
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
                    className={`h-7 rounded-[2px] font-mono-tabular text-[11px] flex items-center justify-center transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--sig-active)] text-[#05140e] font-bold'
                        : isToday
                        ? 'bg-[var(--sig-active-bg)] text-[var(--sig-active)] border border-[rgba(52,211,153,0.45)] font-bold'
                        : cell.inMonth
                        ? 'text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)]'
                        : 'text-[var(--ink-muted)] opacity-40 hover:opacity-75'
                    }`}
                  >
                    {cell.day}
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
                className="font-mono-tabular text-[10.5px] font-semibold text-[var(--sig-active)] hover:underline cursor-pointer"
              >
                Ir a hoy
              </button>
              <span className="font-mono-tabular text-[10px] text-[var(--ink-muted)]">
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
        className={`w-full bg-[var(--bg-inset)] border rounded-[3px] px-3 py-2 text-xs font-mono-tabular text-[var(--ink-primary)] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
          open
            ? 'border-[var(--sig-active)] ring-1 ring-[var(--sig-active)]'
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
