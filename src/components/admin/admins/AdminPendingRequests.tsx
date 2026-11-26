'use client';

import React from 'react';
import { UserCheck, CheckCircle2, X, Check } from 'lucide-react';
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
    <div className="lg:col-span-3 bg-[var(--bg-panel)] border border-[var(--rule-medium)] p-4 sm:p-5 rounded-[4px] flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-[3px] bg-[var(--sig-warn-bg)] border border-[rgba(245,158,11,0.35)] text-[var(--sig-warn)]">
            <UserCheck size={18} />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-[var(--ink-primary)] flex items-center gap-2">
              Solicitudes de Acceso a Administrador
              {requests.length > 0 && (
                <span className="font-mono-tabular px-2 py-0.5 rounded-[2px] bg-[var(--sig-warn-bg)] text-[var(--sig-warn)] text-[10px] font-bold border border-[rgba(245,158,11,0.35)]">
                  {requests.length} pendientes
                </span>
              )}
            </h2>
            <p className="text-[11px] text-[var(--ink-secondary)]">
              Peticiones de alumnos para obtener rol de administrador.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          className="text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--rule-medium)] px-3 py-1.5 rounded-[3px] transition-colors cursor-pointer"
        >
          Actualizar Lista
        </button>
      </div>

      {requests.length === 0 ? (
        <div className="py-6 text-center text-[var(--ink-muted)] text-xs bg-[var(--bg-inset)] rounded-[3px] border border-[var(--rule-hairline)] flex flex-col items-center gap-1.5">
          <CheckCircle2 size={22} className="text-[var(--sig-active)]" />
          <span>No hay solicitudes de acceso pendientes en este momento.</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {requests.map((req) => (
            <div
              key={req.id}
              className="p-4 rounded-[3px] bg-[var(--bg-elevated)] border border-[rgba(245,158,11,0.35)] flex flex-col justify-between gap-3"
            >
              <div className="flex flex-col gap-1">
                <div className="flex justify-between items-start gap-2">
                  <span className="text-xs font-bold text-[var(--ink-primary)]">
                    {req.userName || 'Alumno'}
                  </span>
                  <span className="font-mono-tabular text-[10px] text-[var(--ink-muted)]">
                    {new Date(req.createdAt).toLocaleDateString('es-ES', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <span className="font-mono-tabular text-xs text-[var(--sig-active)]">
                  {req.userEmail}
                </span>
                {req.reason && (
                  <p className="text-[11px] text-[var(--ink-secondary)] italic bg-[var(--bg-inset)] p-2 rounded-[2px] mt-1 border border-[var(--rule-hairline)]">
                    &ldquo;{req.reason}&rdquo;
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--rule-hairline)]">
                <button
                  type="button"
                  onClick={() => onReject(req.id, req.userEmail)}
                  className="px-3 py-1.5 rounded-[3px] bg-[var(--bg-inset)] hover:bg-[var(--sig-danger-bg)] text-[var(--ink-secondary)] hover:text-[var(--sig-danger)] text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1 border border-[var(--rule-medium)]"
                >
                  <X size={13} /> Rechazar
                </button>
                <button
                  type="button"
                  onClick={() => onApprove(req.id, req.userEmail)}
                  className="px-3.5 py-1.5 rounded-[3px] bg-[var(--sig-active)] hover:bg-[#4adeaa] text-[#05140e] text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Check size={13} /> Aceptar como Admin
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
