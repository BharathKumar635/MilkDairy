import mongoose from 'mongoose';
import { AppError } from '../middleware/errorHandler.js';

export function assertDatabaseConnected() {
  if (mongoose.connection.readyState !== 1) {
    throw new AppError('Database is not connected', 503);
  }
}

export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function pickAllowedUpdates(body, allowedFields) {
  const updates = {};
  for (const field of allowedFields) {
    if (body && Object.prototype.hasOwnProperty.call(body, field) && body[field] !== undefined) {
      updates[field] = typeof body[field] === 'string' ? body[field].trim() : body[field];
    }
  }
  if (Object.keys(updates).length === 0) {
    throw new AppError(`At least one updatable field is required: ${allowedFields.join(', ')}`, 400);
  }
  return updates;
}

