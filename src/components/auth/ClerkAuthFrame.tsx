import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

/**
 * Shared Clerk v7 appearance configuration aligned with the warm stone-and-ink
 * Cuaderno de Piedra y Tinta palette.
 */
export const clerkWarmPaperAppearance = {
  variables: {
    colorPrimary: '#3f5e36',
    colorPrimaryForeground: '#f9f9f7',
    colorBackground: '#f9f9f7',
    colorForeground: '#1a1916',
    colorMuted: '#eae9e5',
    colorMutedForeground: '#434038',
    colorInput: '#e3e2de',
    colorInputForeground: '#1a1916',
    colorNeutral: '#1a1916',
    colorBorder: 'rgba(26,25,22,0.24)',
    colorRing: '#3f5e36',
    colorDanger: '#a83524',
    colorSuccess: '#2e6b46',
    colorWarning: '#87520e',
    borderRadius: '2px',
  },
  elements: {
    cardBox:
      '!shadow-none border border-[rgba(26,25,22,0.24)] rounded-[2px] bg-[#f9f9f7]',
    card: 'bg-[#f9f9f7] !shadow-none rounded-none',
    headerTitle: 'text-[#1a1916]',
    headerSubtitle: 'text-[#434038]',
    socialButtonsBlockButton:
      'bg-[#eae9e5] border-[rgba(26,25,22,0.24)] text-[#1a1916] hover:bg-[#dfded9]',
    formFieldLabel: 'text-[#434038]',
    formFieldInput:
      'bg-[#e3e2de] border-[rgba(26,25,22,0.24)] text-[#1a1916] placeholder-[#5c574d]',
    formButtonPrimary:
      '!bg-[#3f5e36] hover:!bg-[#324c2b] !text-[#f9f9f7] !border-0 font-bold',
    footerActionLink: 'text-[#3f5e36] hover:text-[#324c2b]',
  },
} as const;

interface ClerkAuthFrameProps {
  children: React.ReactNode;
}

/** Centered warm-paper frame with a back link to the main timetable. */
export function ClerkAuthFrame({ children }: ClerkAuthFrameProps) {
  return (
    <div className="w-full max-w-md flex flex-col items-center justify-center min-h-[75vh] py-8 mx-auto">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-2 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors bg-[var(--bg-panel)] border border-[var(--rule-medium)] hover:border-[var(--rule-strong)] px-3.5 py-2 rounded-[2px]"
      >
        <ArrowLeft size={14} aria-hidden="true" /> Volver al horario
      </Link>

      <div className="w-full flex justify-center dm2a-clerk-host">{children}</div>
    </div>
  );
}
