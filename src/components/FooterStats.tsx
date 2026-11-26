import React from 'react';

export default function FooterStats() {
  return (
    <footer className="w-full max-w-[1480px] mt-4 px-4 py-2.5 bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[4px] flex flex-wrap items-center justify-between gap-3 text-[11.5px] text-[var(--ink-secondary)]">
      <div className="flex flex-wrap items-center gap-4">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[var(--sig-ok)]" aria-hidden="true" />
          <span className="font-mono-tabular text-[11px]">&lt;50%</span>
          <span>Margen cómodo</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[var(--sig-warn)]" aria-hidden="true" />
          <span className="font-mono-tabular text-[11px]">50–80%</span>
          <span>Aviso</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[var(--sig-danger)]" aria-hidden="true" />
          <span className="font-mono-tabular text-[11px]">&gt;80%</span>
          <span>Cerca del 12% / Superado</span>
        </span>
      </div>

      <div className="font-mono-tabular text-[11px] text-[var(--ink-muted)] flex flex-wrap items-center gap-2">
        <span>
          LÍMITE: <strong className="text-[var(--ink-primary)]">12% CURRÍCULO</strong>
        </span>
        <span className="text-[var(--rule-strong)]">·</span>
        <span>
          CARGA SEMANAL: <strong className="text-[var(--ink-primary)]">30h</strong>
        </span>
        <span className="text-[var(--rule-strong)]">·</span>
        <span>
          Clic en módulo o celda para aislar ·{' '}
          <kbd className="px-1 py-0.5 rounded-[2px] bg-[var(--bg-inset)] border border-[var(--rule-medium)] text-[var(--ink-primary)] text-[10px]">
            Esc
          </kbd>{' '}
          limpia filtro
        </span>
      </div>
    </footer>
  );
}
