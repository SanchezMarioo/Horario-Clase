'use client';

import React, { useEffect } from 'react';
import ErrorFallback from '@/components/ErrorFallback';

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Admin route error:', error);
  }, [error]);

  return (
    <ErrorFallback
      title="Error en el panel de administración"
      description="No se pudo cargar la sección administrativa en este momento. Inténtalo de nuevo o regresa al horario principal."
      onRetry={reset}
      showHomeLink={true}
    />
  );
}
