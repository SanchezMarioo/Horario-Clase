import { z } from 'zod';

/**
 * Comprueba que una cadena YYYY-MM-DD represente una fecha de calendario real.
 */
export function isValidCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export const calendarDateSchema = z
  .string()
  .refine(isValidCalendarDate, 'Fecha de calendario inválida (AAAA-MM-DD)');

export const cuidOrIdSchema = z
  .string()
  .trim()
  .min(1, 'Identificador obligatorio')
  .max(64, 'Identificador demasiado largo');

export function sanitizePlainText(val: string): string {
  return val.trim().replace(/[<>]/g, '');
}
