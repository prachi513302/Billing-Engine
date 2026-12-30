import crypto from 'crypto';

/**
 * Converts a business name into a clean, URL-safe slug (max 100 chars).
 */
export function slugifyBusinessName(name: string): string {
  const base = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100)
    .replace(/-+$/g, '');

  return base || 'business';
}

/**
 * Picks a unique slug using the provided existence check.
 * Appends a numeric suffix first, then a short random suffix as a fallback.
 */
export async function generateUniqueBusinessSlug(
  name: string,
  exists: (candidate: string) => Promise<boolean>,
): Promise<string> {
  const base = slugifyBusinessName(name);
  if (!(await exists(base))) return base;

  for (let i = 2; i <= 25; i += 1) {
    const candidate = `${base}-${i}`;
    if (!(await exists(candidate))) return candidate;
  }

  return `${base}-${crypto.randomBytes(3).toString('hex')}`;
}
