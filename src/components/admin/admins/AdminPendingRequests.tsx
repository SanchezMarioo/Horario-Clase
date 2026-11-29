'use client';

import React from 'react';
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
          onClick={onRefresh}
          className="text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] bg-[var(--bg-panel)] hover:bg-[var(--bg-elevated)] border border-[var(--rule-medium)] px-3 py-1.5 rounded-[2px] transition-colors cursor-pointer"
        >
          Actualizar lista
        </button>
      </div>

      {requests.length === 0 ? (
        <p className="py-3 border-y border-[var(--rule-hairline)] text-xs text-[var(--ink-muted)] m-0">
          No hay solicitudes pendientes en este momento.
        </p>
      ) : (
        <div className="divide-y divide-[var(--rule-hairline)] border border-[var(--rule-medium)] rounded-[2px] bg-[var(--bg-panel)]">
          {requests.map((req) => (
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
                  onClick={() => onReject(req.id, req.userEmail)}
                  className="px-3 py-1.5 rounded-[2px] bg-[var(--bg-inset)] hover:bg-[var(--sig-danger-bg)] text-[var(--ink-secondary)] hover:text-[var(--sig-danger)] text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 border border-[var(--rule-medium)]"
                >
                  <X size={13} /> Rechazar
                </button>
                <button
                  type="button"
                  onClick={() => onApprove(req.id, req.userEmail)}
                  className="px-3.5 py-1.5 rounded-[2px] bg-[var(--sig-active)] hover:bg-[var(--sig-active-hover)] text-[var(--sig-active-ink)] text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Check size={13} /> Aceptar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
