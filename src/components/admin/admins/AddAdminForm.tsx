'use client';

import React, { useState } from 'react';
import { UserPlus, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';

interface AddAdminFormProps {
  onAddAdmin: (email: string, name?: string) => Promise<boolean>;
  isPending: boolean;
}

export default function AddAdminForm({ onAddAdmin, isPending }: AddAdminFormProps) {
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminEmail.trim()) {
      toast.error('Introduce el correo del nuevo administrador');
      return;
    }

    const success = await onAddAdmin(
      newAdminEmail.trim(),
      newAdminName.trim() ? newAdminName.trim() : undefined
    );

    if (success) {
      setNewAdminEmail('');
      setNewAdminName('');
    }
  };

  return (
    <div className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] p-4 sm:p-5 rounded-[4px] flex flex-col gap-4 h-fit">
      <div className="flex items-center gap-2.5">
        <div className="p-2 rounded-[3px] bg-[var(--sig-active-bg)] border border-[rgba(52,211,153,0.35)] text-[var(--sig-active)]">
          <UserPlus size={18} />
        </div>
        <div>
          <h2 className="font-display text-sm font-bold text-[var(--ink-primary)]">
            Dar de alta Administrador
          </h2>
          <p className="text-[11px] text-[var(--ink-secondary)]">
            Añade un compañero por su correo electrónico.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div>
          <label className="font-mono-tabular text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)] block mb-1">
            Correo Electrónico *
          </label>
          <input
            type="email"
            required
            placeholder="ejemplo@gmail.com"
            value={newAdminEmail}
            onChange={(e) => setNewAdminEmail(e.target.value)}
            className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[3px] px-3 py-2 text-xs text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:outline-none focus:border-[var(--sig-active)]"
          />
        </div>

        <div>
          <label className="font-mono-tabular text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)] block mb-1">
            Nombre / Rol (opcional)
          </label>
          <input
            type="text"
            placeholder="Ej. Delegado DM2A, Mario..."
            value={newAdminName}
            onChange={(e) => setNewAdminName(e.target.value)}
            className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[3px] px-3 py-2 text-xs text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:outline-none focus:border-[var(--sig-active)]"
          />
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="mt-1 w-full py-2.5 px-4 rounded-[3px] bg-[var(--sig-active)] hover:bg-[#4adeaa] text-[#05140e] text-xs font-bold transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
        >
          <UserPlus size={14} />
          {isPending ? 'Guardando...' : 'Dar de Alta como Admin'}
        </button>
      </form>

      <div className="p-3 rounded-[3px] bg-[var(--bg-inset)] border border-[var(--rule-hairline)] flex flex-col gap-1.5">
        <span className="font-mono-tabular text-[10.5px] font-semibold text-[var(--sig-active)] uppercase tracking-[0.06em] flex items-center gap-1.5">
          <ShieldCheck size={12} /> Sistema de Solicitudes
        </span>
        <p className="text-[11px] text-[var(--ink-secondary)] leading-relaxed">
          Cualquier alumno puede acceder a <code className="font-mono-tabular text-[var(--sig-active)]">/admin</code> y solicitar permisos. Los superadministradores aprueban las peticiones abajo.
        </p>
      </div>
    </div>
  );
}
