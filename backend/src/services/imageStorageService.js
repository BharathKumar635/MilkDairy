import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { AppError } from '../middleware/errorHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const UPLOADS_DIR = path.resolve(__dirname, '../../uploads');

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

const MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

export function detectImageMimeFromBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return 'image/png';
  }
  if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38) {
    return 'image/gif';
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export function isCloudinaryConfigured(envObj = process.env) {
  return Boolean(
    envObj.CLOUDINARY_CLOUD_NAME &&
      envObj.CLOUDINARY_API_KEY &&
      envObj.CLOUDINARY_API_SECRET
  );
}

export async function uploadToCloudinary(buffer, mimetype, originalname = 'upload.png') {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  const folder = (process.env.CLOUDINARY_FOLDER || 'milkdairy').trim();

  const timestamp = Math.floor(Date.now() / 1000);
  const signaturePayload = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash('sha1').update(signaturePayload).digest('hex');

  const formData = new FormData();
  const blob = new Blob([buffer], { type: mimetype });
  formData.append('file', blob, originalname);
  formData.append('api_key', apiKey);
  formData.append('timestamp', String(timestamp));
  formData.append('folder', folder);
  formData.append('signature', signature);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
    {
      method: 'POST',
      body: formData,
    }
  );

  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.secure_url) {
    throw new AppError(
      result?.error?.message || `Cloudinary upload failed with status ${response.status}`,
      502
    );
  }

  return {
    filename: result.public_id,
    imageUrl: result.secure_url,
    storageProvider: 'cloudinary',
    storagePublicId: result.public_id,
    mimetype,
    size: buffer.length,
  };
}

export async function saveToLocalDisk(buffer, mimetype, originalname = 'upload.png') {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const extFromName = path.extname(originalname || '').toLowerCase();
  const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(extFromName)
    ? extFromName
    : MIME_TO_EXT[mimetype] || '.png';
  const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`;
  const filePath = path.join(UPLOADS_DIR, filename);

  await fs.writeFile(filePath, buffer);

  return {
    filename,
    imageUrl: `/uploads/${filename}`,
    storageProvider: 'local',
    storagePublicId: filename,
    mimetype,
    size: buffer.length,
  };
}

export async function persistUploadedImage({ buffer, mimetype, originalname }) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new AppError('No image data provided', 400);
  }
  if (buffer.length > MAX_IMAGE_SIZE_BYTES) {
    throw new AppError('Image file size cannot exceed 5 MB', 400);
  }

  const detectedMime = detectImageMimeFromBuffer(buffer);
  const resolvedMime = detectedMime || mimetype;
  if (!ALLOWED_IMAGE_MIME_TYPES.has(resolvedMime)) {
    throw new AppError('Only JPEG, PNG, WebP, or GIF images are allowed', 400);
  }

  if (isCloudinaryConfigured()) {
    return uploadToCloudinary(buffer, resolvedMime, originalname);
  }
  return saveToLocalDisk(buffer, resolvedMime, originalname);
}
