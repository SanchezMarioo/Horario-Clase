'use client';

import React, { useState, useEffect, useTransition } from 'react';
import Link from 'next/link';
import {
  ShieldAlert,
  ArrowLeft,
  Send,
  Loader2,
  Clock,
  AlertCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  requestAdminAccessAction,
  getMyAdminRequestStatusAction,
  AdminRequestItem,
} from '@/app/actions/admins';

interface AdminRequestCardProps {
  userEmail?: string;
  userId: string;
}

export default function AdminRequestCard({ userEmail, userId }: AdminRequestCardProps) {
  const [reason, setReason] = useState('');
  const [requestStatus, setRequestStatus] = useState<AdminRequestItem | null>(null);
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
      const res = await requestAdminAccessAction(reason);
      if (!res.success) {
        toast.error('Error al enviar la solicitud', {
          description: res.error || 'No se pudo registrar la solicitud.',
        });
        return;
      }

      toast.success('Solicitud enviada', {
        description: 'Un superadministrador revisará tu solicitud.',
      });

      if (res.data) {
        setRequestStatus(res.data);
      }
    });
  };

  return (
    <div className="w-full max-w-lg mx-auto my-12 bg-[var(--bg-panel)] border border-[var(--rule-strong)] border-t-2 border-t-[var(--sig-active)] rounded-[4px] p-6 sm:p-8 shadow-2xl flex flex-col items-center gap-5">
      <div className="p-3 rounded-[4px] bg-[var(--sig-active-bg)] text-[var(--sig-active)] border border-[rgba(52,211,153,0.4)]">
        <ShieldAlert size={32} />
      </div>

      <div className="text-center">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[2px] bg-[var(--bg-inset)] border border-[var(--rule-medium)] text-[var(--sig-active)] font-mono-tabular text-[10.5px] font-semibold uppercase tracking-[0.06em] mb-2">
          Solicitud de Acceso
        </span>
        <h1 className="font-display text-xl sm:text-2xl font-bold text-[var(--ink-primary)] tracking-tight">
          Panel de Administración DM2A
        </h1>
        <p className="text-xs text-[var(--ink-secondary)] mt-2 max-w-sm leading-relaxed">
          Tu cuenta (<strong className="font-mono-tabular text-[var(--ink-primary)]">{userEmail || userId}</strong>) está autenticada, pero requiere aprobación previa de un{' '}
          <strong className="text-[var(--sig-active)] font-semibold">Superadministrador</strong>.
        </p>
      </div>

      {loadingStatus ? (
        <div className="p-8 text-[var(--ink-secondary)] text-xs flex items-center justify-center gap-2 font-mono-tabular">
          <Loader2 size={16} className="animate-spin text-[var(--sig-active)]" />
          Comprobando estado de tu cuenta...
        </div>
      ) : requestStatus && requestStatus.status === 'pending' ? (
        <div className="w-full bg-[var(--sig-warn-bg)] border border-[rgba(245,158,11,0.35)] p-5 rounded-[3px] flex flex-col items-center text-center gap-3">
          <div className="p-2 rounded-[3px] bg-[var(--bg-inset)] text-[var(--sig-warn)] border border-[rgba(245,158,11,0.35)]">
            <Clock size={22} />
          </div>
          <div>
            <h3 className="font-display text-sm font-bold text-[var(--ink-primary)]">
              Solicitud Pendiente de Revisión
            </h3>
            <p className="text-xs text-[var(--ink-secondary)] mt-1 leading-relaxed">
              Enviada el{' '}
              <strong className="font-mono-tabular text-[var(--ink-primary)]">
                {new Date(requestStatus.createdAt).toLocaleDateString('es-ES', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </strong>
              .
            </p>
            {requestStatus.reason && (
              <p className="text-[11px] text-[var(--ink-secondary)] italic bg-[var(--bg-inset)] px-3 py-1.5 rounded-[2px] mt-2 border border-[var(--rule-hairline)]">
                &ldquo;{requestStatus.reason}&rdquo;
              </p>
            )}
          </div>
          <p className="text-[11px] text-[var(--ink-muted)]">
            Cuando un superadministrador apruebe tu solicitud tendrás acceso automático.
          </p>
          <button
            type="button"
            onClick={loadStatus}
            className="text-xs font-semibold text-[var(--sig-warn)] bg-[var(--bg-inset)] hover:bg-[var(--bg-elevated)] border border-[rgba(245,158,11,0.35)] px-4 py-1.5 rounded-[3px] transition-colors cursor-pointer"
          >
            Actualizar Estado
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSendRequest}
          className="w-full bg-[var(--bg-inset)] p-4 sm:p-5 rounded-[3px] border border-[var(--rule-medium)] flex flex-col gap-3.5"
        >
          {requestStatus && requestStatus.status === 'rejected' && (
            <div className="p-3 rounded-[3px] bg-[var(--sig-danger-bg)] border border-[rgba(248,113,113,0.35)] text-xs text-[var(--sig-danger)] flex items-center gap-2">
              <AlertCircle size={15} className="shrink-0" />
              <span>Tu solicitud anterior fue rechazada. Puedes volver a enviarla indicando tu rol o motivo.</span>
            </div>
          )}

          <div className="flex flex-col gap-1.5 text-left">
            <label className="font-mono-tabular text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
              Motivo o Rol en el Curso (opcional)
            </label>
            <textarea
              rows={3}
              placeholder="Ej. Soy delegado de clase DM2A, quiero colaborar en las fechas del calendario..."
              value={reason}
              maxLength={250}
              onChange={(e) => setReason(e.target.value)}
              className="w-full bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[3px] px-3 py-2 text-xs text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:outline-none focus:border-[var(--sig-active)] resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full py-2.5 rounded-[3px] bg-[var(--sig-active)] hover:bg-[#4adeaa] text-[#05140e] text-xs font-bold transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {isPending ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                Enviando solicitud...
              </>
            ) : (
              <>
                <Send size={14} />
                Enviar Solicitud al Superadministrador
              </>
            )}
          </button>
        </form>
      )}

      <Link
        href="/"
        className="inline-flex items-center gap-2 px-4 py-2 rounded-[3px] bg-[var(--bg-elevated)] border border-[var(--rule-medium)] text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--rule-strong)] transition-colors"
      >
        <ArrowLeft size={14} /> Volver al Horario
      </Link>
    </div>
  );
}
