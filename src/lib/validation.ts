import { z } from 'zod';
import { SUBJECT_IDS } from '@/types/schedule';
import {
  isValidCalendarDate,
  MAX_CALENDAR_YEAR,
  MIN_CALENDAR_YEAR,
} from '@/lib/calendarUtils';

export { isValidCalendarDate };

export const calendarDateSchema = z
  .string()
  .refine(
    isValidCalendarDate,
    `Fecha de calendario inválida (AAAA-MM-DD entre ${MIN_CALENDAR_YEAR} y ${MAX_CALENDAR_YEAR})`
  );

export const subjectIdSchema = z.enum(SUBJECT_IDS, {
  message: 'Asignatura inválida',
});

export const calendarSubjectIdSchema = z.enum([...SUBJECT_IDS, 'general'] as const, {
  message: 'Asignatura inválida',
});

export const normalizedEmailSchema = z
  .string()
  .trim()
  .email('Introduce un correo electrónico válido')
  .max(150, 'Correo demasiado largo')
  .transform((val) => val.toLowerCase());

export const optionalTimeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Formato de hora inválido (HH:mm)')
  .nullish()
  .or(z.literal(''))
  .transform((val) => (val && val.length > 0 ? val : undefined));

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
