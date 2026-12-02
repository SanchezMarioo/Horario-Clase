import { z } from 'zod';

const MIN_CALENDAR_YEAR = 2020;
const MAX_CALENDAR_YEAR = 2035;

/**
 * Comprueba que una cadena YYYY-MM-DD represente una fecha de calendario real entre 2020 y 2035.
 */
export function isValidCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (year < MIN_CALENDAR_YEAR || year > MAX_CALENDAR_YEAR) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export const calendarDateSchema = z
  .string()
  .refine(
    isValidCalendarDate,
    `Fecha de calendario inválida (AAAA-MM-DD entre ${MIN_CALENDAR_YEAR} y ${MAX_CALENDAR_YEAR})`
  );

export const cuidOrIdSchema = z
  .string()
  .trim()
  .min(1, 'Identificador obligatorio')
  .max(128, 'Identificador demasiado largo')
  .regex(/^[a-z0-9_-]{1,128}$/i, 'Identificador inválido');

export function sanitizePlainText(val: string): string {
  return val
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

export function sanitizeSingleLineText(val: string, max = 100): string {
  return val
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
    .trim();
}

/**
 * Valida longitud antes de sanitizar y vuelve a exigir min..max tras limpiar espacios y '<' / '>'.
 */
export function plainTextSchema(min: number, max: number, label = 'Este campo') {
  return z
    .string()
    .max(max, `${label} no puede exceder ${max} caracteres`)
    .transform(sanitizePlainText)
    .pipe(
      z
        .string()
        .min(min, `${label} debe tener al menos ${min} caracteres`)
        .max(max, `${label} no puede exceder ${max} caracteres`)
    );
}

/**
 * Variante opcional: admite undefined/null/"" (devuelve undefined), pero rechaza texto que quede vacío tras sanitizar.
 */
export function optionalPlainTextSchema(max: number, label = 'Este campo') {
  return z
    .union([z.literal(''), plainTextSchema(1, max, label)])
    .nullish()
    .transform((val) => (val && val.length > 0 ? val : undefined));
}
