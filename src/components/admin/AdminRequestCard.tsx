'use client';

import React, { useState, useEffect, useTransition } from 'react';
import Link from 'next/link';
import { ArrowLeft, Send, Loader2, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import {
  requestAdminAccessAction,
  getMyAdminRequestStatusAction,
  MyAdminRequestStatus,
} from '@/app/actions/admins';

interface AdminRequestCardProps {
  userEmail?: string;
}

export default function AdminRequestCard({ userEmail }: AdminRequestCardProps) {
  const [reason, setReason] = useState('');
  const [requestStatus, setRequestStatus] = useState<MyAdminRequestStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [isPending, startTransition] = useTransition();

  const loadStatus = async () => {
    setLoadingStatus(true);
    const res = await getMyAdminRequestStatusAction();
    if (res.success && res.data) {
      setRequestStatus(res.data);
    } else {
      setRequestStatus(null);
    }
    setLoadingStatus(false);
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const handleSendRequest = (e: React.FormEvent) => {
    e.preventDefault();

    startTransition(async () => {
      const res = await requestAdminAccessAction(reason.trim() ? reason.trim() : undefined);
      if (!res.success) {
        toast.error('Error al enviar la solicitud', {
          description: res.error || 'No se pudo registrar la solicitud.',
        });
        return;
      }

      toast.success('Solicitud enviada', {
        description: 'Un superadministrador revisará tu petición.',
      });

      if (res.data) {
        setRequestStatus(res.data);
      }
    });
  };

  return (
    <div className="w-full max-w-lg mx-auto my-10 bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[2px] p-6 flex flex-col gap-5">
      <div>
        <h1 className="text-xl font-bold text-[var(--ink-primary)] tracking-[-0.015em]">
          Acceso al panel de administración
        </h1>
        <p className="text-xs text-[var(--ink-secondary)] mt-1.5 leading-relaxed">
          La cuenta <strong className="font-mono-tabular text-[var(--ink-primary)]">{userEmail || 'tu cuenta'}</strong> requiere aprobación previa de un superadministrador de DM2A.
        </p>
      </div>

      {loadingStatus ? (
        <div className="py-6 text-[var(--ink-secondary)] text-xs flex items-center gap-2 font-mono-tabular">
          <Loader2 size={16} className="animate-spin text-[var(--sig-active)]" />
          Comprobando estado de tu solicitud...
        </div>
      ) : requestStatus && requestStatus.status === 'pending' ? (
        <div className="w-full bg-[var(--bg-inset)] border border-[var(--rule-medium)] p-4 rounded-[2px] flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[var(--sig-warn)]">
              Solicitud pendiente de revisión
            </h2>
            <span className="font-mono-tabular text-xs text-[var(--ink-muted)]">
              {new Date(requestStatus.createdAt).toLocaleDateString('es-ES', {
                day: 'numeric',
                month: 'short',
              })}
            </span>
          </div>

          {requestStatus.reason && (
            <p className="text-xs text-[var(--ink-secondary)] bg-[var(--bg-panel)] px-3 py-2 rounded-[2px] border border-[var(--rule-hairline)] m-0">
              &ldquo;{requestStatus.reason}&rdquo;
            </p>
          )}

          <p className="text-xs text-[var(--ink-muted)] m-0">
            Cuando se apruebe tendrás acceso directo al volver a entrar en /admin.
          </p>

          <div>
            <button
              type="button"
              onClick={loadStatus}
              className="text-xs font-semibold text-[var(--sig-active)] hover:underline cursor-pointer"
            >
              Comprobar estado ahora
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSendRequest}
          className="w-full bg-[var(--bg-inset)] p-4 rounded-[2px] border border-[var(--rule-medium)] flex flex-col gap-3.5"
        >
          {requestStatus && requestStatus.status === 'rejected' && (
            <div className="p-3 rounded-[2px] bg-[var(--sig-danger-bg)] border border-[rgba(168,53,36,0.4)] text-xs text-[var(--sig-danger)] flex items-center gap-2">
              <AlertCircle size={15} className="shrink-0" />
              <span>Tu solicitud anterior fue rechazada. Puedes volver a enviarla indicando tu rol.</span>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-[var(--ink-secondary)]">
              Motivo o rol en el curso (opcional)
            </label>
            <textarea
              rows={3}
              placeholder="Ej. Soy delegado de clase DM2A y gestiono las fechas del calendario..."
              value={reason}
              maxLength={250}
              onChange={(e) => setReason(e.target.value)}
              className="w-full bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[2px] px-3 py-2 text-xs text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:outline-none focus:border-[var(--sig-active)] resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full py-2.5 rounded-[2px] bg-[var(--sig-active)] hover:bg-[var(--sig-active-hover)] text-[var(--sig-active-ink)] text-xs font-bold transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {isPending ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                Enviando solicitud...
              </>
            ) : (
              <>
                <Send size={14} />
                Enviar solicitud
              </>
            )}
          </button>
        </form>
      )}

      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-[2px] bg-[var(--bg-inset)] border border-[var(--rule-medium)] text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--rule-strong)] transition-colors"
        >
          <ArrowLeft size={14} /> Volver al horario
        </Link>
      </div>
    </div>
  );
}
