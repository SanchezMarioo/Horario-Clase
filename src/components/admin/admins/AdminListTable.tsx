'use client';

import React from 'react';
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
    <div className="flex flex-col gap-3">
      <div>
        <h2 className="text-sm font-bold text-[var(--ink-primary)] m-0">
          Administradores activos ({admins.length})
        </h2>
        <p className="text-xs text-[var(--ink-muted)] mt-0.5 m-0">
          Usuarios con permisos para publicar fechas y gestionar faltas.
        </p>
      </div>

      <div className="w-full overflow-x-auto bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[2px]">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-[var(--bg-inset)] font-mono-tabular text-xs text-[var(--ink-muted)] border-b border-[var(--rule-medium)]">
              <th className="py-2.5 px-3 font-semibold">Administrador</th>
              <th className="py-2.5 px-3 font-semibold">Alta por</th>
              <th className="py-2.5 px-3 font-semibold">Fecha</th>
              <th className="py-2.5 px-3 text-right font-semibold">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--rule-hairline)]">
            {admins.map((adm) => {
              const isCurrentUser =
                adm.email.toLowerCase() === currentUserEmail?.toLowerCase();

              return (
                <tr key={adm.id} className="hover:bg-[var(--bg-elevated)] transition-colors">
                  <td className="py-2.5 px-3">
                    <div className="flex flex-col">
                      <span className="font-semibold text-[var(--ink-primary)] flex flex-wrap items-center gap-2">
                        <span className="font-mono-tabular">{adm.email}</span>
                        {isCurrentUser && (
                          <span className="font-mono-tabular text-[11px] font-bold text-[var(--sig-active)]">
                            · Tú
                          </span>
                        )}
                        {(adm.isSuper || adm.isEnvSuperadmin) && (
                          <span className="font-mono-tabular text-[11px] font-bold text-[var(--sig-event)]">
                            · Superadmin
                          </span>
                        )}
                      </span>
                      {adm.name && (
                        <span className="text-xs text-[var(--ink-secondary)]">{adm.name}</span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-[var(--ink-secondary)] text-xs">
                    {adm.addedBy || 'Directo'}
                  </td>
                  <td className="py-2.5 px-3 font-mono-tabular text-[var(--ink-muted)] text-xs whitespace-nowrap">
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
                      <span className="font-mono-tabular text-[11px] text-[var(--ink-muted)]">
                        {isCurrentUser
                          ? 'Protegido'
                          : adm.isEnvSuperadmin
                          ? 'Solo en .env'
                          : 'Solo superadmin'}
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
