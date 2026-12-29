import crypto from 'crypto';

/**
 * Generates a cryptographically strong opaque token (base64url encoded).
 */
export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

/**
 * Computes a SHA-256 hex digest for safely storing opaque tokens / refresh tokens in DB.
 */
export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

/**
 * Converts a duration string such as "15m", "1h", "7d", "30d" into milliseconds.
 */
export function parseDurationToMs(duration: string): number {
  const match = duration.trim().match(/^(\d+)\s*(s|m|h|d)$/i);
  if (!match) {
    throw new Error(`Invalid duration format: "${duration}". Expected e.g. "15m", "1d", "30d".`);
  }

  const value = Number(match[1]);
  const unit = match[2].toLowerCase();

  switch (unit) {
    case 's':
      return value * 1000;
    case 'm':
      return value * 60 * 1000;
    case 'h':
      return value * 60 * 60 * 1000;
    case 'd':
      return value * 24 * 60 * 60 * 1000;
    default:
      throw new Error(`Unsupported duration unit: "${unit}".`);
  }
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
