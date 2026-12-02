/**
 * Extrae el origen FAPI de Clerk desde NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY.
 * @returns {string} Origen HTTPS validado o cadena vacía si no aplica.
 */
export function resolveClerkOrigin() {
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
