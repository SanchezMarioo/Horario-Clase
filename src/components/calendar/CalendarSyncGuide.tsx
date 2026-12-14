'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CalendarPlus,
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Info,
  Mail,
  RefreshCw,
  Smartphone,
} from 'lucide-react';
import { toast } from 'sonner';
import { SUBJECT_MODULES } from '@/data/scheduleData';
import type { SubjectId } from '@/types/schedule';

type SyncPlatform = 'ios' | 'android' | 'outlook' | 'file';
type FeedScope = 'exam' | 'all';

interface GuideStep {
  label: string;
  title: string;
  detail: string;
  done?: boolean;
}

const PLATFORM_OPTIONS: ReadonlyArray<{
  id: SyncPlatform;
  label: string;
  hint: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  {
    id: 'ios',
    label: 'iPhone / iPad / Mac',
    hint: 'Apple Calendar · 1 toque',
    icon: Smartphone,
  },
  {
    id: 'android',
    label: 'Android / Google Calendar',
    hint: 'Desde navegador web',
    icon: Globe,
  },
  {
    id: 'outlook',
    label: 'Outlook',
    hint: 'Web o escritorio',
    icon: Mail,
  },
  {
    id: 'file',
    label: 'Descargar archivo (.ics)',
    hint: 'Copia puntual sin auto-refresco',
    icon: Download,
  },
];

function buildFeedRelativePath(scope: FeedScope, subject: 'all' | SubjectId): string {
  const params = new URLSearchParams();
  if (scope === 'exam') {
    params.set('type', 'exam');
  }
  if (subject !== 'all') {
    params.set('subject', subject);
  }
  const qs = params.toString();
  return qs ? `/api/calendar.ics?${qs}` : '/api/calendar.ics';
}

function StepStrip({ steps }: { steps: readonly GuideStep[] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--rule-medium)] border border-[var(--rule-medium)] bg-[var(--bg-panel)] rounded-[2px]">
      {steps.map((step) => (
        <div key={step.label} className="p-3.5 flex flex-col gap-1">
          <span
            className={`text-xs font-bold ${
              step.done ? 'text-[var(--sig-ok)]' : 'text-[var(--sig-active)]'
            }`}
          >
            {step.label}
          </span>
          <span className="text-[13px] font-semibold text-[var(--ink-primary)] leading-snug">
            {step.title}
          </span>
          <span className="text-xs text-[var(--ink-secondary)] leading-relaxed">
            {step.detail}
          </span>
        </div>
      ))}
    </div>
  );
}

interface CalendarSyncExplorerProps {
  defaultSubject?: 'all' | SubjectId;
  compact?: boolean;
}

export function CalendarSyncExplorer({
  defaultSubject = 'all',
  compact = false,
}: CalendarSyncExplorerProps) {
  const [platform, setPlatform] = useState<SyncPlatform>('ios');
  const [scope, setScope] = useState<FeedScope>('exam');
  const [subject, setSubject] = useState<'all' | SubjectId>(defaultSubject);
  const [copied, setCopied] = useState(false);
  const [locationInfo, setLocationInfo] = useState<{ origin: string; host: string } | null>(
    null
  );

  useEffect(() => {
    setSubject(defaultSubject);
  }, [defaultSubject]);

  useEffect(() => {
    setLocationInfo({
      origin: window.location.origin,
      host: window.location.host,
    });
  }, []);

  const relativePath = useMemo(() => buildFeedRelativePath(scope, subject), [scope, subject]);
  const httpsUrl = locationInfo ? `${locationInfo.origin}${relativePath}` : relativePath;
  const webcalUrl = locationInfo ? `webcal://${locationInfo.host}${relativePath}` : relativePath;
  const downloadUrl = relativePath.includes('?')
    ? `${relativePath}&download=1`
    : `${relativePath}?download=1`;

  const selectedMod = useMemo(
    () => (subject !== 'all' ? SUBJECT_MODULES.find((m) => m.id === subject) ?? null : null),
    [subject]
  );

  const calendarTitle = scope === 'exam' ? 'Exámenes DM2A' : 'Calendario DM2A';
  const previewTitle =
    scope === 'exam'
      ? `[${selectedMod ? selectedMod.code : 'PMDM'}] Examen · Parcial Trimestral`
      : `[${selectedMod ? selectedMod.code : 'AD'}] Tarea · Entrega Práctica`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(httpsUrl);
      setCopied(true);
      toast.success('Enlace copiado al portapapeles');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('No se pudo copiar automáticamente. Selecciona el enlace manualmente.');
    }
  };

  const iosSteps: GuideStep[] = [
    {
      label: 'Paso 1 · Safari',
      title: 'Pulsa el botón verde de abajo',
      detail: 'Si abriste la web dentro de WhatsApp, dale primero a «Abrir en Safari».',
    },
    {
      label: 'Paso 2 · iOS',
      title: 'Acepta «Suscribirse»',
      detail: `Tu iPhone preguntará si quieres añadir «${calendarTitle}».`,
    },
    {
      label: 'Paso 3 · Listo',
      title: 'Actualización automática',
      detail: 'Cuando haya exámenes nuevos o cambios, aparecen solos en tu app Calendario.',
      done: true,
    },
  ];

  const androidSteps: GuideStep[] = [
    {
      label: 'Paso 1 · Aquí',
      title: 'Copia el enlace .ics',
      detail: 'Usa el botón «Copiar enlace» de abajo para llevarlo al portapapeles.',
    },
    {
      label: 'Paso 2 · Web Google',
      title: 'Otros calendarios (+) → Desde URL',
      detail: 'En móvil, activa «Sitio para ordenadores» en Chrome si no ves esa opción.',
    },
    {
      label: 'Paso 3 · App Android',
      title: 'Aparece en Google Calendar',
      detail: 'Se sincroniza con tu cuenta Google y baja automáticamente a tu móvil.',
      done: true,
    },
  ];

  const outlookSteps: GuideStep[] = [
    {
      label: 'Paso 1 · Copiar',
      title: 'Copia el enlace .ics',
      detail: 'Incluye el filtro que hayas seleccionado arriba.',
    },
    {
      label: 'Paso 2 · Outlook',
      title: 'Agregar calendario → Desde la web',
      detail: 'En la vista de calendario de Outlook Web o de escritorio.',
    },
    {
      label: 'Paso 3 · Importar',
      title: 'Pega la URL y pon nombre',
      detail: 'Queda suscrito y se sincroniza con tu cuenta Outlook.',
      done: true,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Selector de qué se incluye */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3 border-b border-[var(--rule-hairline)]">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-[var(--ink-secondary)]">
            Qué quieres recibir en tu calendario
          </span>
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setScope('exam')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-[2px] border transition-colors cursor-pointer ${
                scope === 'exam'
                  ? 'bg-[var(--sig-danger-bg)] text-[var(--sig-danger)] border-[rgba(168,53,36,0.45)]'
                  : 'bg-[var(--bg-panel)] border-[var(--rule-medium)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Solo exámenes
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              title="Incluye exámenes, entregas, proyectos, festivos y vacaciones escolares"
              className={`px-3 py-1.5 text-xs font-semibold rounded-[2px] border transition-colors cursor-pointer ${
                scope === 'all'
                  ? 'bg-[var(--ink-primary)] text-[var(--bg-panel)] border-[var(--ink-primary)]'
                  : 'bg-[var(--bg-panel)] border-[var(--rule-medium)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Todo (y festivos)
            </button>
          </div>
        </div>

        <div className="sm:w-64">
          <label
            htmlFor={compact ? 'modal-sync-subject' : 'guide-sync-subject'}
            className="text-xs font-semibold text-[var(--ink-secondary)] block mb-1.5"
          >
            Filtrar por módulo (opcional)
          </label>
          <select
            id={compact ? 'modal-sync-subject' : 'guide-sync-subject'}
            value={subject}
            onChange={(e) => setSubject(e.target.value as 'all' | SubjectId)}
            className="w-full bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[2px] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)] cursor-pointer"
          >
            <option value="all">Todos los módulos de DM2A</option>
            {SUBJECT_MODULES.map((mod) => (
              <option key={mod.id} value={mod.id}>
                [{mod.code}] {mod.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Selector de dispositivo + Guía paso a paso */}
      <div
        className={`grid grid-cols-1 ${
          compact ? 'gap-4' : 'lg:grid-cols-[260px_1fr] gap-5'
        } items-start`}
      >
        <div
          role="tablist"
          aria-label="Elegir dispositivo o aplicación"
          className={
            compact
              ? 'grid grid-cols-2 sm:grid-cols-4 gap-1.5'
              : 'grid grid-cols-2 sm:grid-cols-4 lg:flex lg:flex-col gap-1.5 lg:border-r lg:border-[var(--rule-medium)] lg:pr-4'
          }
        >
          {PLATFORM_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = platform === opt.id;
            const tabId = `${compact ? 'modal' : 'guide'}-tab-${opt.id}`;
            const panelId = `${compact ? 'modal' : 'guide'}-sync-tabpanel`;
            return (
              <button
                key={opt.id}
                id={tabId}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={panelId}
                onClick={() => setPlatform(opt.id)}
                className={`text-left px-3 py-2 rounded-[2px] border transition-colors cursor-pointer flex items-start gap-2.5 ${
                  active
                    ? 'bg-[var(--bg-panel)] border-[var(--sig-active)] text-[var(--ink-primary)]'
                    : 'bg-transparent border-[var(--rule-hairline)] text-[var(--ink-secondary)] hover:bg-[var(--bg-elevated)] hover:border-[var(--rule-medium)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Icon
                  size={15}
                  className={`shrink-0 mt-0.5 ${
                    active ? 'text-[var(--sig-active)]' : 'text-[var(--ink-muted)]'
                  }`}
                />
                <span className="flex flex-col min-w-0">
                  <span className="text-xs font-bold leading-tight">{opt.label}</span>
                  {!compact && (
                    <span className="text-xs text-[var(--ink-muted)] leading-snug mt-0.5">
                      {opt.hint}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {/* Detalle visual de la plataforma elegida */}
        <div
          id={`${compact ? 'modal' : 'guide'}-sync-tabpanel`}
          role="tabpanel"
          aria-labelledby={`${compact ? 'modal' : 'guide'}-tab-${platform}`}
          className="flex flex-col gap-4 min-w-0"
        >
          {platform === 'ios' && (
            <>
              <StepStrip steps={iosSteps} />

              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href={webcalUrl}
                  className="py-2.5 px-4 rounded-[2px] bg-[var(--sig-active)] hover:bg-[var(--sig-active-hover)] text-[var(--sig-active-ink)] text-xs font-bold transition-colors inline-flex items-center gap-2"
                >
                  <Smartphone size={14} />
                  Suscribirse en iPhone / Apple
                </a>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="py-2.5 px-3 rounded-[2px] bg-[var(--bg-panel)] hover:bg-[var(--bg-elevated)] border border-[var(--rule-medium)] hover:border-[var(--rule-strong)] text-xs font-semibold text-[var(--ink-primary)] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check size={13} className="text-[var(--sig-ok)]" />
                      Enlace copiado
                    </>
                  ) : (
                    <>
                      <Copy size={13} />
                      Copiar enlace manual
                    </>
                  )}
                </button>
              </div>

              <div className="border-t border-[var(--rule-hairline)] pt-2.5 text-xs text-[var(--ink-secondary)] space-y-1 leading-relaxed">
                <p className="m-0 font-semibold text-[var(--ink-primary)]">
                  ¿No te salta el aviso automático al pulsar el botón?
                </p>
                <p className="m-0">
                  Pulsa <strong>Copiar enlace manual</strong> y ve en tu iPhone a{' '}
                  <span className="font-mono-tabular text-[var(--ink-primary)]">
                    Ajustes → Apps → Calendario → Cuentas de calendario → Añadir cuenta → Otra → Añadir calendario suscrito
                  </span>{' '}
                  y pega el enlace.
                </p>
              </div>
            </>
          )}

          {platform === 'android' && (
            <>
              <StepStrip steps={androidSteps} />

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="https://calendar.google.com/calendar/u/0/r/settings/addbyurl"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2.5 px-4 rounded-[2px] bg-[var(--sig-active)] hover:bg-[var(--sig-active-hover)] text-[var(--sig-active-ink)] text-xs font-bold transition-colors inline-flex items-center gap-2"
                >
                  <ExternalLink size={14} />
                  Abrir «Desde URL» en Google Calendar
                </a>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="py-2.5 px-3.5 rounded-[2px] bg-[var(--bg-panel)] hover:bg-[var(--bg-elevated)] border border-[var(--rule-medium)] hover:border-[var(--rule-strong)] text-xs font-semibold text-[var(--ink-primary)] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check size={13} className="text-[var(--sig-ok)]" />
                      Enlace copiado
                    </>
                  ) : (
                    <>
                      <Copy size={13} />
                      Copiar enlace
                    </>
                  )}
                </button>
              </div>

              <p className="m-0 text-xs text-[var(--ink-secondary)] flex items-start gap-1.5 leading-relaxed">
                <Info size={14} className="shrink-0 mt-0.5 text-[var(--ink-secondary)]" />
                <span>
                  La app móvil de Google Calendar no permite añadir URLs directamente; por eso se pega una sola vez en{' '}
                  <strong className="text-[var(--ink-primary)]">calendar.google.com</strong> (en ordenador o Chrome en modo escritorio). Google tarda unas horas en refrescar cambios nuevos.
                </span>
              </p>
            </>
          )}

          {platform === 'outlook' && (
            <>
              <StepStrip steps={outlookSteps} />

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="py-2.5 px-4 rounded-[2px] bg-[var(--sig-active)] hover:bg-[var(--sig-active-hover)] text-[var(--sig-active-ink)] text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check size={14} />
                      Enlace copiado
                    </>
                  ) : (
                    <>
                      <Copy size={14} />
                      Copiar enlace para Outlook
                    </>
                  )}
                </button>
              </div>
            </>
          )}

          {platform === 'file' && (
            <>
              <div className="border-y border-[var(--rule-medium)] bg-[var(--bg-panel)] px-3.5 py-3 text-xs text-[var(--ink-secondary)] space-y-1.5 leading-relaxed">
                <p className="m-0 font-bold text-[var(--ink-primary)]">
                  Importación puntual sin suscripción
                </p>
                <p className="m-0">
                  Al descargar el archivo <code className="font-mono-tabular text-[var(--ink-primary)]">.ics</code> añades los exámenes actuales a cualquier app de calendario, pero{' '}
                  <strong className="text-[var(--ink-primary)]">no se actualizará solo</strong> si en clase se cambia una fecha. Para actualizaciones automáticas usa{' '}
                  <strong className="text-[var(--ink-primary)]">iPhone / Apple</strong>,{' '}
                  <strong className="text-[var(--ink-primary)]">Android</strong> u{' '}
                  <strong className="text-[var(--ink-primary)]">Outlook</strong>.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={downloadUrl}
                  download
                  className="py-2.5 px-4 rounded-[2px] bg-[var(--sig-active)] hover:bg-[var(--sig-active-hover)] text-[var(--sig-active-ink)] text-xs font-bold transition-colors inline-flex items-center gap-2"
                >
                  <Download size={14} />
                  Descargar {scope === 'exam' ? 'dm2a-examenes.ics' : 'dm2a-calendario.ics'}
                </a>
              </div>
            </>
          )}

          {/* Caja de enlace siempre visible + vista previa real de cómo llega al móvil */}
          <div className="pt-3 border-t border-[var(--rule-hairline)] grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-4 items-start">
            <div className="space-y-1 min-w-0">
              <label
                htmlFor={compact ? 'modal-feed-url' : 'guide-feed-url'}
                className="text-xs font-semibold text-[var(--ink-secondary)] block"
              >
                URL directa del calendario (.ics)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id={compact ? 'modal-feed-url' : 'guide-feed-url'}
                  type="text"
                  readOnly
                  value={httpsUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 min-w-0 bg-[var(--bg-panel)] border border-[var(--rule-medium)] rounded-[2px] px-2.5 py-1.5 font-mono-tabular text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--sig-active)]"
                />
                <button
                  type="button"
                  onClick={handleCopy}
                  className="shrink-0 py-1.5 px-2.5 rounded-[2px] bg-[var(--bg-panel)] hover:bg-[var(--bg-elevated)] border border-[var(--rule-medium)] hover:border-[var(--rule-strong)] text-xs font-semibold text-[var(--ink-primary)] transition-colors inline-flex items-center gap-1 cursor-pointer"
                >
                  {copied ? (
                    <Check size={13} className="text-[var(--sig-ok)]" />
                  ) : (
                    <Copy size={13} />
                  )}
                  <span>{copied ? 'Copiado' : 'Copiar'}</span>
                </button>
              </div>
            </div>

            {!compact && (
              <div className="border-t sm:border-t-0 xl:border-l border-[var(--rule-hairline)] pt-2 xl:pt-0 xl:pl-4 flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink-secondary)]">
                    <Bell size={12} className="text-[var(--sig-active)]" /> Así lo verás en tu móvil
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-[var(--ink-muted)]">
                    <RefreshCw size={11} /> Auto
                  </span>
                </div>
                <div className="text-xs font-bold text-[var(--ink-primary)] truncate">
                  {previewTitle}
                </div>
                <div className="text-xs text-[var(--ink-muted)]">
                  Aviso automático 1 día antes (09:00 si es todo el día)
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

interface CalendarSyncGuideProps {
  activeSubjectFilter?: 'all' | SubjectId;
}

export default function CalendarSyncGuide({
  activeSubjectFilter = 'all',
}: CalendarSyncGuideProps) {
  return (
    <section
      id="sincronizar-movil"
      aria-labelledby="sync-guide-heading"
      className="w-full max-w-[1440px] mt-6 pt-5 border-t-2 border-[var(--ink-primary)] space-y-4"
    >
      <div className="pb-3 border-b border-[var(--rule-medium)]">
        <h2
          id="sync-guide-heading"
          className="text-base sm:text-lg font-bold text-[var(--ink-primary)] tracking-[-0.015em] m-0 flex items-center gap-2"
        >
          <CalendarPlus size={17} className="text-[var(--sig-active)] shrink-0" />
          <span>Llévate los exámenes en el calendario de tu móvil</span>
        </h2>
        <p className="text-xs text-[var(--ink-secondary)] mt-1 mb-0">
          Suscripción pública gratuita (.ics / webcal) sin registro: configúrala una vez y los exámenes nuevos aparecerán solos en tu calendario.
        </p>
      </div>

      <CalendarSyncExplorer defaultSubject={activeSubjectFilter} />
    </section>
  );
}
