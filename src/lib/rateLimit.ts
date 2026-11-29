import 'server-only';
import { PublicActionError } from '@/lib/actionErrors';

const MAX_RATE_LIMIT_KEYS = 2000;
const windows = new Map<string, number[]>();

function pruneExpiredKeys(now: number): void {
  // Eliminamos entradas cuyos timestamps han expirado o superan una ventana razonable
  for (const [entryKey, timestamps] of windows.entries()) {
    if (timestamps.length === 0 || timestamps[timestamps.length - 1] < now - 3_600_000) {
      windows.delete(entryKey);
    }
  }
  while (windows.size >= MAX_RATE_LIMIT_KEYS) {
    const oldestKey = windows.keys().next().value;
    if (!oldestKey) break;
    windows.delete(oldestKey);
  }
}

/**
 * Limitador de ventana deslizante acotado en memoria por clave.
 * Lanza PublicActionError cuando se supera el máximo permitido.
 */
export function checkRateLimit(key: string, maxRequests: number, windowMs: number): void {
  const now = Date.now();
  const cutoff = now - windowMs;
  const existing = windows.get(key) ?? [];
  const active = existing.filter((ts) => ts > cutoff);

  if (active.length >= maxRequests) {
    windows.set(key, active);
    throw new PublicActionError(
      'Demasiadas solicitudes en poco tiempo. Espera unos segundos e inténtalo de nuevo.'
    );
  }

  if (!windows.has(key) && windows.size >= MAX_RATE_LIMIT_KEYS) {
    pruneExpiredKeys(now);
  }

  active.push(now);
  windows.set(key, active);
}
