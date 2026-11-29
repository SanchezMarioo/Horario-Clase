'use client';

import React, { useState } from 'react';
import { X, Check } from 'lucide-react';
import { AdminRequestItem } from '@/app/actions/admins';

interface AdminPendingRequestsProps {
  requests: AdminRequestItem[];
  onApprove: (id: string, email: string) => Promise<void>;
  onReject: (id: string, email: string) => Promise<void>;
  onRefresh: () => Promise<void>;
}

export default function AdminPendingRequests({
  requests,
  onApprove,
  onReject,
  onRefresh,
}: AdminPendingRequestsProps) {
  const [processingIds, setProcessingIds] = useState<Set<string>>(new Set());
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleAction = async (
    id: string,
    email: string,
    fn: (id: string, email: string) => Promise<void>
  ) => {
    if (processingIds.has(id)) return;
    setProcessingIds((prev) => new Set(prev).add(id));
    try {
      await fn(id, email);
    } finally {
      setProcessingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const handleRefreshClick = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div className="lg:col-span-3 flex flex-col gap-3 pt-2 border-t border-[var(--rule-medium)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-[var(--ink-primary)] m-0">
            Solicitudes de acceso ({requests.length})
          </h2>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5 m-0">
            Peticiones de alumnos para obtener rol de administrador.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefreshClick}
          disabled={isRefreshing}
          className="text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] bg-[var(--bg-panel)] hover:bg-[var(--bg-elevated)] border border-[var(--rule-medium)] px-3 py-1.5 rounded-[2px] transition-colors cursor-pointer disabled:opacity-50"
        >
          {isRefreshing ? 'Actualizando...' : 'Actualizar lista'}
        </button>
      </div>

      {requests.length === 0 ? (
        <p className="py-3 border-y border-[var(--rule-hairline)] text-xs text-[var(--ink-muted)] m-0">
          No hay solicitudes pendientes en este momento.
        </p>
      ) : (
        <div className="divide-y divide-[var(--rule-hairline)] border border-[var(--rule-medium)] rounded-[2px] bg-[var(--bg-panel)]">
          {requests.map((req) => {
            const isProcessing = processingIds.has(req.id);
            return (
              <div
                key={req.id}
                className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[var(--ink-primary)]">
                      {req.userName || 'Alumno'}
                    </span>
                    <span className="font-mono-tabular text-xs font-semibold text-[var(--sig-active)]">
                      {req.userEmail}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[var(--ink-muted)]">
                      · {new Date(req.createdAt).toLocaleDateString('es-ES', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  {req.reason && (
                    <p className="text-xs text-[var(--ink-secondary)] m-0">
                      &ldquo;{req.reason}&rdquo;
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => handleAction(req.id, req.userEmail, onReject)}
                    className="px-3 py-1.5 rounded-[2px] bg-[var(--bg-inset)] hover:bg-[var(--sig-danger-bg)] text-[var(--ink-secondary)] hover:text-[var(--sig-danger)] text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 border border-[var(--rule-medium)] disabled:opacity-50"
                  >
                    <X size={13} /> Rechazar
                  </button>
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => handleAction(req.id, req.userEmail, onApprove)}
                    className="px-3.5 py-1.5 rounded-[2px] bg-[var(--sig-active)] hover:bg-[var(--sig-active-hover)] text-[var(--sig-active-ink)] text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Check size={13} /> Aceptar
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
