'use client';

import React, { useEffect } from 'react';
import ErrorFallback from '@/components/ErrorFallback';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Application route error:', error);
  }, [error]);

  return (
    <ErrorFallback
      title="No se pudo cargar esta vista"
      description="Ha ocurrido un error inesperado al cargar la información del horario. Puedes reintentarlo o volver a la página principal."
      onRetry={reset}
      showHomeLink={true}
    />
  );
}
