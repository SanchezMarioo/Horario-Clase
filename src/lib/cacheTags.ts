export const CACHE_TAGS = {
  calendar: 'calendar-events',
  absences: 'absences',
  absencesAdmin: 'absences-admin',
  admins: 'app-admins',
  adminRequests: 'admin-requests',
} as const;

export function getUserAbsenceCacheTags(
  userId?: string | null,
  userEmail?: string | null
): string[] {
  const tags: string[] = [];
  const safeId = userId?.trim();
  const safeEmail = userEmail?.trim().toLowerCase();
  if (safeId) tags.push(`absences:user:${safeId}`);
  if (safeEmail) tags.push(`absences:email:${safeEmail}`);
  return tags;
}
