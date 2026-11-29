'use client';

import React, { useEffect } from 'react';
import ErrorFallback from '@/components/ErrorFallback';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Global application error:', error);
  }, [error]);

  return (
    <html lang="es">
      <body
        className="antialiased min-h-screen flex flex-col items-center justify-center px-4 py-6"
        style={{
          backgroundColor: '#ededeb',
          color: '#1a1916',
          fontFamily: '"Hanken Grotesk", system-ui, -apple-system, sans-serif',
        }}
      >
        <ErrorFallback
          title="Error inesperado de la aplicación"
          description="Se ha producido un fallo crítico al renderizar la página. Pulsa reintentar para recargar la vista."
          onRetry={reset}
          showHomeLink={true}
        />
      </body>
    </html>
  );
}
