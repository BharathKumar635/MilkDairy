import { z } from 'zod';
import type { BackendClient, ImageStorageMeta } from '../services/backendClient.js';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const MIME_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export const imageInputSchemaFields = {
  imageBase64: z
    .string()
    .nullish()
    .describe('Base64-encoded image bytes (or data URI) of the original uploaded image.'),
  imageDataUrl: z
    .string()
    .nullish()
    .describe('Optional data:image/...;base64,... URL of the original uploaded image.'),
  imageMimeType: z
    .string()
    .nullish()
    .describe('Optional MIME type (image/jpeg, image/png, image/webp, or image/gif).'),
  imageFileName: z.string().nullish().describe('Optional filename for the uploaded image.'),
  imageUrl: z
    .string()
    .nullish()
    .describe('Optional already-hosted image URL (http/https or /uploads/...). Never pass a fake URL.'),
};

export interface ImageTransferInput {
  imageBase64?: string | null;
  imageDataUrl?: string | null;
  imageMimeType?: string | null;
  imageFileName?: string | null;
  imageUrl?: string | null;
}

export interface TransferredImageResult {
  imageUrl: string;
  imageStorage?: ImageStorageMeta;
  imageTransferred: boolean;
}

export function detectImageMime(buffer: Buffer): string | null {
  if (buffer.length < 4) return null;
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

export async function transferImageIfProvided(
  client: BackendClient,
  input: ImageTransferInput
): Promise<TransferredImageResult> {
  const rawBase64Input = (input.imageDataUrl || input.imageBase64 || '').trim();

  if (rawBase64Input) {
    let base64Body = rawBase64Input;
    let headerMime: string | undefined;

    const dataUriMatch = rawBase64Input.match(/^data:([^;]+);base64,(.+)$/is);
    if (dataUriMatch) {
      headerMime = dataUriMatch[1].toLowerCase().trim();
      base64Body = dataUriMatch[2].trim();
    }

    const compactBase64 = base64Body.replace(/\s+/g, '');
    if (!compactBase64 || compactBase64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(compactBase64)) {
      throw new Error('Provided image base64 content is malformed');
    }

    const buffer = Buffer.from(compactBase64, 'base64');
    if (buffer.length === 0) {
      throw new Error('Provided image base64 content is empty or invalid');
    }
    if (buffer.length > MAX_IMAGE_BYTES) {
      throw new Error('Image exceeds maximum allowed size of 5 MB');
    }

    const detectedMime = detectImageMime(buffer);
    const resolvedMime =
      detectedMime ||
      (input.imageMimeType ? input.imageMimeType.toLowerCase().trim() : undefined) ||
      headerMime;

    if (!resolvedMime || !ALLOWED_MIME_TYPES.has(resolvedMime)) {
      throw new Error('Unsupported image format. Only JPEG, PNG, WebP, and GIF images are allowed');
    }

    const ext = MIME_EXT[resolvedMime] || 'png';
    const filename =
      (input.imageFileName && input.imageFileName.trim()) || `upload-${Date.now()}.${ext}`;

    const uploaded = await client.uploadImage(buffer, filename, resolvedMime);
    return {
      imageUrl: uploaded.imageUrl,
      imageStorage: {
        provider: uploaded.storageProvider,
        publicId: uploaded.storagePublicId,
      },
      imageTransferred: true,
    };
  }

  const cleanUrl = (input.imageUrl || '').trim();
  if (cleanUrl) {
    if (cleanUrl.startsWith('data:')) {
      throw new Error('Pass base64 data via imageBase64/imageDataUrl so it can be uploaded to persistent storage');
    }
    if (!/^https?:\/\//i.test(cleanUrl) && !cleanUrl.startsWith('/uploads/')) {
      throw new Error('imageUrl must be an http(s) URL or a valid /uploads/ path');
    }
    return {
      imageUrl: cleanUrl,
      imageTransferred: true,
    };
  }

  return {
    imageUrl: '',
    imageTransferred: false,
  };
}
