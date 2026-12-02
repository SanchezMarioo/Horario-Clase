import 'server-only';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import type { ActionResult } from '@/types/actions';

export type { ActionResult };

/**
 * Error explícito cuyos mensajes están diseñados para mostrarse al usuario final.
 */
export class PublicActionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PublicActionError';
  }
}

/**
 * Convierte errores internos o de validación en mensajes seguros sin filtrar detalles de infraestructura.
 */
export function toSafeActionErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof z.ZodError) {
    return error.issues[0]?.message || fallback;
  }

  if (error instanceof PublicActionError) {
    return error.message;
  }

  console.error('Unexpected server action error:', error);
  return fallback;
}

/**
 * Ejecuta una consulta Prisma única mapeando P2025 (registro inexistente o condición incumplida)
 * a un PublicActionError sin necesitar findUnique previo ni transacción adicional.
 */
export async function handlePrismaNotFound<T>(
  operation: Promise<T>,
  notFoundMessage: string
): Promise<T> {
  try {
    return await operation;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      throw new PublicActionError(notFoundMessage);
    }
    throw error;
  }
}

/**
 * Envoltorio estándar de Server Action con manejo seguro de errores.
 */
export async function runAction<T>(
  fn: () => Promise<T>,
  fallbackError: string
): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: toSafeActionErrorMessage(error, fallbackError),
    };
  }
}

/**
 * Envoltorio de Server Action que también permite adjuntar un mensaje de confirmación.
 */
export async function runActionWithMessage<T>(
  fn: () => Promise<{ data: T; message?: string }>,
  fallbackError: string
): Promise<ActionResult<T>> {
  try {
    const { data, message } = await fn();
    return message !== undefined
      ? { success: true, data, message }
      : { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: toSafeActionErrorMessage(error, fallbackError),
    };
  }
}
