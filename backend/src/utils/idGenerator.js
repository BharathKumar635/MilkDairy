import crypto from 'crypto';

/**
 * Generates a unique, backend-controlled business identifier with a domain prefix.
 * Format: <PREFIX>-<8 uppercase hex characters>
 */
export function generateEntityId(prefix) {
  const normalizedPrefix = String(prefix || 'ID').toUpperCase().trim();
  const suffix = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `${normalizedPrefix}-${suffix}`;
}
