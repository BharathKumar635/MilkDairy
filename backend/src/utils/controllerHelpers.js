import mongoose from 'mongoose';
import { AppError } from '../middleware/errorHandler.js';
import {
  deleteLocalUploadFile,
  persistUploadedImage,
} from '../services/imageStorageService.js';
import { fetchRemoteImageSecurely } from '../services/remoteImageService.js';

export function assertDatabaseConnected() {
  if (mongoose.connection.readyState !== 1) {
    throw new AppError('Database is not connected', 503);
  }
}

export function cleanStr(val) {
  if (val === null || val === undefined) return '';
  return typeof val === 'string' ? val.trim() : String(val).trim();
}

export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function parseOptionalNumberField(rawVal, field, label, errors) {
  if (rawVal === undefined) return undefined;
  if (rawVal === null || rawVal === '') return null;
  const num = Number(rawVal);
  if (Number.isNaN(num) || !Number.isFinite(num) || num < 0) {
    errors.push({ field, message: `${label} must be a non-negative number` });
    return undefined;
  }
  return num;
}

export function parseOptionalDateField(rawVal, field, label, errors) {
  if (rawVal === undefined) return undefined;
  const raw = cleanStr(rawVal);
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    errors.push({ field, message: `${label} must be a valid date` });
    return undefined;
  }
  return parsed;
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

export function buildIdFilter(customIdField, rawId) {
  const cleanId = cleanStr(rawId);
  if (!cleanId) {
    throw new AppError('A valid record ID is required', 400);
  }
  if (/^[a-f0-9]{24}$/i.test(cleanId) && mongoose.Types.ObjectId.isValid(cleanId)) {
    return {
      $or: [
        { [customIdField]: cleanId },
        { _id: new mongoose.Types.ObjectId(cleanId) },
      ],
    };
  }
  return { [customIdField]: cleanId };
}

export function assertDeleteConfirmed(req) {
  const bodyConfirmed = req.body?.confirm === true;
  const queryConfirmed = String(req.query?.confirm || '').toLowerCase() === 'true';
  if (!bodyConfirmed && !queryConfirmed) {
    throw new AppError(
      'Explicit confirmation (confirm: true) is required before permanent deletion',
      400
    );
  }
}

export async function resolveImageFieldsFromBody(body = {}) {
  const sourceImageUrl = cleanStr(body.sourceImageUrl);
  const imageUrl = cleanStr(body.imageUrl);

  if (imageUrl && imageUrl.startsWith('data:')) {
    throw new AppError(
      'Raw base64 data URLs cannot be stored directly; upload images via /api/uploads',
      400
    );
  }

  if (sourceImageUrl) {
    const remote = await fetchRemoteImageSecurely(sourceImageUrl);
    const stored = await persistUploadedImage({
      buffer: remote.buffer,
      mimetype: remote.contentType,
      originalname: remote.filename,
    });
    return {
      imageUrl: stored.imageUrl,
      imageStorage: {
        provider: stored.storageProvider,
        publicId: stored.storagePublicId,
      },
      storedImageMeta: stored,
    };
  }

  const imageStorage =
    imageUrl && body.imageStorage && typeof body.imageStorage === 'object'
      ? {
          provider: cleanStr(body.imageStorage.provider),
          publicId: cleanStr(body.imageStorage.publicId),
        }
      : undefined;

  return { imageUrl, imageStorage };
}

export async function cleanupUnreferencedLocalImage(imageUrl, models = []) {
  if (!imageUrl || typeof imageUrl !== 'string' || !imageUrl.startsWith('/uploads/')) {
    return false;
  }
  for (const Model of models) {
    const stillReferenced = await Model.exists({ imageUrl });
    if (stillReferenced) {
      return false;
    }
  }
  return deleteLocalUploadFile(imageUrl);
}
