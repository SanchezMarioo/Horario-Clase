import React, { memo } from 'react';

function FooterStatsComponent() {
  return (
    <footer className="w-full max-w-[1440px] mt-6 pt-3 border-t border-[var(--rule-medium)] flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--ink-secondary)]">
      <div className="flex flex-wrap items-center gap-4">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[var(--sig-ok)]" aria-hidden="true" />
          <span className="font-mono-tabular">&lt;50%</span>
          <span>Margen cómodo</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[var(--sig-warn)]" aria-hidden="true" />
          <span className="font-mono-tabular">50–80%</span>
          <span>Aviso</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[var(--sig-danger)]" aria-hidden="true" />
          <span className="font-mono-tabular">&gt;80%</span>
          <span>Cerca del 12% / Superado</span>
        </span>
      </div>

      <div className="font-mono-tabular text-xs text-[var(--ink-muted)] flex flex-wrap items-center gap-2">
        <span>
          Límite: <strong className="text-[var(--ink-primary)]">12% currículo</strong>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Carga semanal: <strong className="text-[var(--ink-primary)]">30h</strong>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Clic en módulo o celda para filtrar ·{' '}
          <kbd className="px-1.5 py-0.5 rounded-[2px] bg-[var(--bg-inset)] border border-[var(--rule-medium)] text-[var(--ink-primary)] text-[11px]">
            Esc
          </kbd>{' '}
          limpia
        </span>
      </div>
    </footer>
  );
}

export default memo(FooterStatsComponent);
