'use client';

import React from 'react';
import { Users } from 'lucide-react';
import { AdminItem } from '@/app/actions/admins';

interface AdminListTableProps {
  admins: AdminItem[];
  currentUserEmail?: string;
  onRemoveAdmin: (admin: AdminItem) => void;
  isPending: boolean;
  canManage?: boolean;
}

export default function AdminListTable({
  admins,
  currentUserEmail,
  onRemoveAdmin,
  isPending,
  canManage = false,
}: AdminListTableProps) {
  return (
    <div className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] p-4 sm:p-5 rounded-[4px] flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-[3px] bg-[var(--sig-active-bg)] border border-[rgba(52,211,153,0.35)] text-[var(--sig-active)]">
            <Users size={18} />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-[var(--ink-primary)]">
              Administradores Activos
            </h2>
            <p className="text-[11px] text-[var(--ink-secondary)]">
              Usuarios con permisos para publicar exámenes y gestionar el sistema.
            </p>
          </div>
        </div>

        <span className="font-mono-tabular text-xs font-bold text-[var(--sig-active)] bg-[var(--sig-active-bg)] px-2.5 py-1 rounded-[2px] border border-[rgba(52,211,153,0.35)]">
          {admins.length} {admins.length === 1 ? 'Admin' : 'Admins'}
        </span>
      </div>

      <div className="w-full overflow-x-auto border border-[var(--rule-hairline)] rounded-[3px]">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-[var(--bg-inset)] font-mono-tabular text-[10.5px] uppercase tracking-[0.06em] text-[var(--ink-muted)] border-b border-[var(--rule-medium)]">
              <th className="py-2.5 px-3">Administrador</th>
              <th className="py-2.5 px-3">Alta Por</th>
              <th className="py-2.5 px-3">Fecha</th>
              <th className="py-2.5 px-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--rule-hairline)] bg-[var(--bg-elevated)]">
            {admins.map((adm) => {
              const isCurrentUser =
                adm.email.toLowerCase() === currentUserEmail?.toLowerCase();

              return (
                <tr key={adm.id} className="hover:bg-[var(--bg-hover)] transition-colors">
                  <td className="py-2.5 px-3">
                    <div className="flex flex-col">
                      <span className="font-semibold text-[var(--ink-primary)] flex flex-wrap items-center gap-1.5">
                        <span className="font-mono-tabular">{adm.email}</span>
                        {isCurrentUser && (
                          <span className="font-mono-tabular text-[9.5px] bg-[var(--sig-active-bg)] text-[var(--sig-active)] border border-[rgba(52,211,153,0.35)] px-1.5 py-0.2 rounded-[2px]">
                            Tú
                          </span>
                        )}
                        {(adm.isSuper || adm.isEnvSuperadmin) && (
                          <span className="font-mono-tabular text-[9.5px] bg-[var(--sig-event-bg)] text-[var(--sig-event)] border border-[rgba(251,191,36,0.35)] px-1.5 py-0.2 rounded-[2px] font-bold">
                            Superadmin
                          </span>
                        )}
                      </span>
                      {adm.name && (
                        <span className="text-[11px] text-[var(--ink-secondary)]">{adm.name}</span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-[var(--ink-secondary)] text-[11px]">
                    {adm.addedBy || 'Directo'}
                  </td>
                  <td className="py-2.5 px-3 font-mono-tabular text-[var(--ink-muted)] text-[11px] whitespace-nowrap">
                    {adm.createdAt ? adm.createdAt.split('T')[0] : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    {canManage && !adm.isEnvSuperadmin && !isCurrentUser ? (
                      <button
                        type="button"
                        onClick={() => onRemoveAdmin(adm)}
                        disabled={isPending}
                        title="Revocar permisos"
                        className="px-2.5 py-1 rounded-[2px] text-xs font-semibold text-[var(--sig-danger)] hover:bg-[var(--sig-danger-bg)] transition-colors cursor-pointer"
                      >
                        Revocar
                      </button>
                    ) : (
                      <span className="font-mono-tabular text-[10px] text-[var(--ink-muted)]">
                        {isCurrentUser
                          ? 'Protegido'
                          : adm.isEnvSuperadmin
                          ? 'Solo en .env'
                          : 'Solo Superadmin'}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
