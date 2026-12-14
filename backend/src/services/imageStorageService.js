import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import env from '../config/env.js';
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

export const MAX_IMAGE_SIZE_BYTES = env.maxImageUploadBytes;

const MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const SHARP_FORMAT_TO_MIME = {
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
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

/**
 * Validate actual image integrity via sharp and optimize oversized images while
 * preserving visual quality.
 */
export async function validateAndProcessImage(buffer, declaredMime = '') {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new AppError('No image data provided', 400);
  }
  if (buffer.length > env.maxImageUploadBytes) {
    throw new AppError(
      `Image file size cannot exceed ${Math.round(env.maxImageUploadBytes / (1024 * 1024))} MB`,
      400
    );
  }

  const magicMime = detectImageMimeFromBuffer(buffer);
  if (!magicMime || !ALLOWED_IMAGE_MIME_TYPES.has(magicMime)) {
    throw new AppError('Only JPEG, PNG, WebP, or GIF images are allowed', 400);
  }

  let metadata;
  try {
    metadata = await sharp(buffer, { failOn: 'error', animated: true }).metadata();
  } catch {
    throw new AppError('Invalid or corrupted image file', 400);
  }

  const decodedMime = SHARP_FORMAT_TO_MIME[String(metadata.format || '').toLowerCase()];
  if (!decodedMime || !ALLOWED_IMAGE_MIME_TYPES.has(decodedMime)) {
    throw new AppError('Only JPEG, PNG, WebP, or GIF images are allowed', 400);
  }

  // Reject explicit text/svg spoofed declarations
  if (declaredMime && declaredMime.includes('svg')) {
    throw new AppError('SVG images are not allowed', 400);
  }

  const maxDim = env.imageMaxDimension;
  const quality = Math.min(Math.max(env.imageQuality, 50), 95);
  const width = metadata.width || 0;
  const height = metadata.height || 0;
  const needsResize = width > maxDim || height > maxDim;
  const isAnimatedGif = decodedMime === 'image/gif' && (metadata.pages || 1) > 1;
  const shouldCompress = needsResize || buffer.length > 512 * 1024;

  if (!shouldCompress || isAnimatedGif) {
    return {
      buffer,
      mimetype: decodedMime,
      width,
      height,
      compressed: false,
    };
  }

  let pipeline = sharp(buffer, { failOn: 'error' }).rotate();
  if (needsResize) {
    pipeline = pipeline.resize({
      width: maxDim,
      height: maxDim,
      fit: 'inside',
      withoutEnlargement: true,
    });
  }

  let outMime = decodedMime;
  if (decodedMime === 'image/jpeg') {
    pipeline = pipeline.jpeg({ quality, mozjpeg: true });
  } else if (decodedMime === 'image/png') {
    // Convert very large opaque PNG photos > 1.5 MB to WebP or high-compression PNG
    if (buffer.length > 1.5 * 1024 * 1024) {
      pipeline = pipeline.webp({ quality });
      outMime = 'image/webp';
    } else {
      pipeline = pipeline.png({ compressionLevel: 9, palette: true });
    }
  } else if (decodedMime === 'image/webp') {
    pipeline = pipeline.webp({ quality });
  } else if (decodedMime === 'image/gif') {
    pipeline = pipeline.webp({ quality });
    outMime = 'image/webp';
  }

  const processed = await pipeline.toBuffer({ resolveWithObject: true });

  // Keep original bytes if re-encoding did not resize and didn't reduce size
  if (!needsResize && processed.data.length >= buffer.length) {
    return {
      buffer,
      mimetype: decodedMime,
      width,
      height,
      compressed: false,
    };
  }

  return {
    buffer: processed.data,
    mimetype: outMime,
    width: processed.info.width || width,
    height: processed.info.height || height,
    compressed: true,
  };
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
      signal: AbortSignal.timeout(15000),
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
  const safeExt = MIME_TO_EXT[mimetype] || '.png';
  const base = path.basename(originalname || 'upload', path.extname(originalname || '')).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
  const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${base ? `-${base}` : ''}${safeExt}`;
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
  const processed = await validateAndProcessImage(buffer, mimetype);

  const stored = isCloudinaryConfigured()
    ? await uploadToCloudinary(processed.buffer, processed.mimetype, originalname)
    : await saveToLocalDisk(processed.buffer, processed.mimetype, originalname);

  return {
    ...stored,
    width: processed.width,
    height: processed.height,
    compressed: processed.compressed,
  };
}

export async function deleteLocalUploadFile(imageUrl) {
  if (!imageUrl || typeof imageUrl !== 'string' || !imageUrl.startsWith('/uploads/')) {
    return false;
  }
  const safeName = path.basename(imageUrl.slice('/uploads/'.length));
  if (!safeName || safeName === '.gitkeep') {
    return false;
  }
  const targetPath = path.join(UPLOADS_DIR, safeName);
  try {
    await fs.unlink(targetPath);
    return true;
  } catch {
    return false;
  }
}
