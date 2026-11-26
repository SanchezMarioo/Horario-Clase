import type { Metadata } from 'next';
import { ClerkProvider } from '@clerk/nextjs';
import { Toaster } from 'sonner';
import './globals.css';

export const metadata: Metadata = {
  title: 'DM2A · Horario y Límite de Faltas (2º DAM)',
  description:
    'Consola de control de horario semanal, agenda compartida y límite de faltas de asistencia (12% currículo) para 2º DAM (DM2A).',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider>
      <html lang="es">
        <head>
          <link rel="preconnect" href="https://fonts.googleapis.com" />
          <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
          <link
            rel="stylesheet"
            href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap"
          />
        </head>
        <body className="font-sans antialiased bg-[var(--bg-canvas)] text-[var(--ink-primary)] min-h-screen flex flex-col items-center px-3 py-2.5 sm:px-5 sm:py-3 relative overflow-x-hidden selection:bg-[var(--sig-active-bg)] selection:text-[var(--sig-active)]">
          {children}

          <Toaster
            theme="dark"
            position="top-right"
            richColors
            closeButton
            visibleToasts={2}
            duration={2400}
            gap={8}
            toastOptions={{
              style: {
                background: '#151816',
                border: '1px solid rgba(236, 232, 223, 0.18)',
                borderRadius: '4px',
                color: '#ece8df',
                fontSize: '13px',
                fontFamily: 'var(--font-sans)',
              },
            }}
          />
        </body>
      </html>
    </ClerkProvider>
  );
}
