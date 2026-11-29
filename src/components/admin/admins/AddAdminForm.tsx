'use client';

import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';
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
    <div className="bg-[var(--bg-panel)] border border-[var(--rule-medium)] p-4 sm:p-5 rounded-[2px] flex flex-col gap-4 h-fit">
      <div>
        <h2 className="text-sm font-bold text-[var(--ink-primary)]">
          Dar de alta administrador
        </h2>
        <p className="text-xs text-[var(--ink-muted)] mt-0.5">
          Añade un delegado o compañero por su correo.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div>
          <label
            htmlFor="new-admin-email"
            className="text-xs font-semibold text-[var(--ink-secondary)] block mb-1"
          >
            Correo electrónico *
          </label>
          <input
            id="new-admin-email"
            type="email"
            required
            placeholder="ejemplo@gmail.com"
            value={newAdminEmail}
            onChange={(e) => setNewAdminEmail(e.target.value)}
            className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[2px] px-3 py-2 text-xs text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:outline-none focus:border-[var(--sig-active)]"
          />
        </div>

        <div>
          <label
            htmlFor="new-admin-name"
            className="text-xs font-semibold text-[var(--ink-secondary)] block mb-1"
          >
            Nombre o rol (opcional)
          </label>
          <input
            id="new-admin-name"
            type="text"
            placeholder="Ej. Delegado DM2A"
            value={newAdminName}
            onChange={(e) => setNewAdminName(e.target.value)}
            className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] rounded-[2px] px-3 py-2 text-xs text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:outline-none focus:border-[var(--sig-active)]"
          />
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="mt-1 w-full py-2.5 px-4 rounded-[2px] bg-[var(--sig-active)] hover:bg-[var(--sig-active-hover)] text-[var(--sig-active-ink)] text-xs font-bold transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
        >
          <UserPlus size={14} />
          {isPending ? 'Guardando...' : 'Dar de alta como admin'}
        </button>
      </form>

      <p className="text-xs text-[var(--ink-muted)] leading-relaxed pt-3 border-t border-[var(--rule-hairline)] m-0">
        Cualquier alumno autenticado puede entrar en <code className="font-mono-tabular text-[var(--ink-primary)]">/admin</code> para solicitar acceso.
      </p>
    </div>
  );
}
