import 'server-only';
import { headers } from 'next/headers';
import { PublicActionError } from '@/lib/actionErrors';

const MAX_RATE_LIMIT_KEYS = 2000;
const EVICTION_TARGET_SIZE = Math.floor(MAX_RATE_LIMIT_KEYS * 0.9);
const RATE_LIMIT_STALE_MS = 3_600_000;
const windows = new Map<string, number[]>();

function pruneAndBatchEvict(now: number): void {
  // Eliminamos entradas cuyo último timestamp haya expirado y liberamos un lote del 10% si sigue lleno
  const expiredCutoff = now - RATE_LIMIT_STALE_MS;
  for (const [entryKey, timestamps] of windows.entries()) {
    const latestTs = timestamps[timestamps.length - 1];
    if (latestTs === undefined || latestTs < expiredCutoff) {
      windows.delete(entryKey);
    }
  }
  if (windows.size >= MAX_RATE_LIMIT_KEYS) {
    for (const oldestKey of windows.keys()) {
      windows.delete(oldestKey);
      if (windows.size <= EVICTION_TARGET_SIZE) break;
    }
  }
}

/**
 * Limitador de ventana deslizante acotado en memoria por clave.
 * Nota: En despliegues serverless el estado en memoria es por instancia; si se requiere
 * cumplimiento estricto entre múltiples instancias conviene respaldarlo con un almacén
 * distribuido (por ejemplo, Upstash Redis).
 * Lanza PublicActionError cuando se supera el máximo permitido.
 */
export function checkRateLimit(key: string, maxRequests: number, windowMs: number): void {
  const now = Date.now();
  const cutoff = now - windowMs;
  const existing = windows.get(key);

  let active: number[];
  if (!existing || existing.length === 0) {
    active = [];
  } else {
    let firstActiveIdx = 0;
    while (firstActiveIdx < existing.length && existing[firstActiveIdx] <= cutoff) {
      firstActiveIdx++;
    }
    active = firstActiveIdx === 0 ? existing : existing.slice(firstActiveIdx);
  }

  if (active.length >= maxRequests) {
    if (existing && active !== existing) {
      windows.set(key, active);
    }
    throw new PublicActionError(
      'Demasiadas solicitudes en poco tiempo. Espera unos segundos e inténtalo de nuevo.'
    );
  }

  if (!existing && windows.size >= MAX_RATE_LIMIT_KEYS) {
    pruneAndBatchEvict(now);
  }

  const next = active === existing ? [...active, now] : (active.push(now), active);
  if (existing && windows.size >= EVICTION_TARGET_SIZE) {
    windows.delete(key);
  }
  windows.set(key, next);
}

/**
 * Aplica limitación de tasa por usuario autenticado o, en su ausencia, por IP del cliente
 * obtenida de cabeceras de servidor.
 */
export async function checkCallerRateLimit(
  actionKey: string,
  userId: string | null,
  maxRequests: number,
  windowMs = 60_000
): Promise<void> {
  const trimmedUserId = userId?.trim();
  if (trimmedUserId) {
    checkRateLimit(`${actionKey}:user:${trimmedUserId}`, maxRequests, windowMs);
    return;
  }

  const headerStore = await headers();
  const vercelIp = headerStore.get('x-vercel-forwarded-for')?.split(',')[0]?.trim();
  const realIp = headerStore.get('x-real-ip')?.trim();
  const forwardedIp = headerStore.get('x-forwarded-for')?.split(',')[0]?.trim();
  const rawIp = vercelIp || realIp || forwardedIp || 'anonymous';
  const clientIp =
    rawIp
      .toLowerCase()
      .replace(/[^a-z0-9.:_-]/g, '')
      .slice(0, 64) || 'anonymous';

  checkRateLimit(`${actionKey}:ip:${clientIp}`, maxRequests, windowMs);
}
