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

/**
 * Generates a random 5-digit numeric ID string between 10000 and 99999.
 */
export function generateFiveDigitId() {
  return String(crypto.randomInt(10000, 100000));
}

/**
 * Generates a 5-digit ID that does not currently exist in the given Mongoose model.
 */
export async function generateUniqueFiveDigitId(Model, idField, maxAttempts = 30) {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const candidate = generateFiveDigitId();
    const existing = await Model.exists({ [idField]: candidate });
    if (!existing) {
      return candidate;
    }
  }
  throw new Error(`Unable to generate a unique 5-digit ${idField} after ${maxAttempts} attempts`);
}

/**
 * Creates a Mongoose document with a unique 5-digit ID, retrying safely on concurrent duplicate-key collisions.
 */
export async function createWithUniqueFiveDigitId(Model, idField, payload, maxRetries = 5) {
  let lastError;
  for (let attempt = 0; attempt < maxRetries; attempt += 1) {
    const uniqueId = await generateUniqueFiveDigitId(Model, idField);
    try {
      const doc = await Model.create({
        ...payload,
        [idField]: uniqueId,
      });
      return doc;
    } catch (error) {
      const isDuplicateIdError =
        error?.code === 11000 &&
        error?.keyPattern &&
        Object.prototype.hasOwnProperty.call(error.keyPattern, idField);

      if (!isDuplicateIdError) {
        throw error;
      }
      lastError = error;
    }
  }
  throw lastError || new Error(`Failed to assign unique ${idField}`);
}
