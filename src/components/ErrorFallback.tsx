'use client';

import React from 'react';

interface ErrorFallbackProps {
  title: string;
  description: string;
  onRetry: () => void;
  showHomeLink?: boolean;
}

export default function ErrorFallback({
  title,
  description,
  onRetry,
  showHomeLink = true,
}: ErrorFallbackProps) {
  return (
    <div
      className="w-full min-h-[60vh] flex items-center justify-center px-4 py-10"
      style={{ backgroundColor: '#ededeb', color: '#1a1916' }}
    >
      <div
        role="alert"
        className="w-full max-w-md rounded-[2px] border p-6 flex flex-col gap-4"
        style={{
          backgroundColor: '#f9f9f7',
          borderColor: 'rgba(26, 25, 22, 0.24)',
        }}
      >
        <div className="flex flex-col gap-1.5">
          <span
            className="font-mono text-[11px] font-bold uppercase tracking-[0.06em]"
            style={{ color: '#a83524' }}
          >
            Incidencia técnica
          </span>
          <h1
            className="text-lg font-bold tracking-[-0.015em] m-0"
            style={{ color: '#1a1916' }}
          >
            {title}
          </h1>
          <p
            className="text-xs leading-relaxed m-0"
            style={{ color: '#434038' }}
          >
            {description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[rgba(26,25,22,0.12)]">
          <button
            type="button"
            onClick={onRetry}
            className="px-4 py-2 rounded-[2px] text-xs font-bold cursor-pointer transition-opacity hover:opacity-90"
            style={{
              backgroundColor: '#3f5e36',
              color: '#f9f9f7',
            }}
          >
            Reintentar
          </button>

          {showHomeLink && (
            <a
              href="/"
              className="px-4 py-2 rounded-[2px] border text-xs font-semibold no-underline transition-opacity hover:opacity-85"
              style={{
                backgroundColor: '#e3e2de',
                borderColor: 'rgba(26, 25, 22, 0.24)',
                color: '#1a1916',
              }}
            >
              Volver al horario
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
