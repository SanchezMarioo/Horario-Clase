import type { Metadata } from 'next';
import { Toaster } from 'sonner';
import './globals.css';

function resolveClerkOrigin(): string {
  const pubKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || '';
  const parts = pubKey.split('_');
  if (parts.length < 3) return '';
  try {
    const host = Buffer.from(parts.slice(2).join('_'), 'base64')
      .toString('utf8')
      .replace(/\$$/, '')
      .trim();
    return /^[a-z0-9.-]+$/i.test(host) ? `https://${host}` : '';
  } catch {
    return '';
  }
}

const clerkOrigin = resolveClerkOrigin();

export const metadata: Metadata = {
  title: 'DM2A · Horario y Límite de Faltas (2º DAM)',
  description:
    'Horario semanal, control del límite del 12% de faltas y agenda compartida de exámenes y entregas para 2º DAM (DM2A).',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <head>
        <link
          rel="preload"
          href="/fonts/hanken-grotesk-latin.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/chivo-mono-latin.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        {clerkOrigin && (
          <>
            <link rel="preconnect" href={clerkOrigin} crossOrigin="anonymous" />
            <link rel="dns-prefetch" href={clerkOrigin} />
          </>
        )}
      </head>
      <body className="font-sans antialiased bg-[var(--bg-canvas)] text-[var(--ink-primary)] min-h-screen flex flex-col items-center px-3 py-3 sm:px-6 sm:py-5 overflow-x-hidden">
        {children}

        <Toaster
          theme="light"
          position="bottom-right"
          closeButton
          visibleToasts={3}
          duration={2800}
          gap={10}
          toastOptions={{
            unstyled: false,
            classNames: {
              toast: 'dm2a-toast',
              title: 'dm2a-toast-title',
              description: 'dm2a-toast-desc',
              actionButton: 'dm2a-toast-action',
              cancelButton: 'dm2a-toast-cancel',
              closeButton: 'dm2a-toast-close',
            },
          }}
        />
      </body>
    </html>
  );
}
