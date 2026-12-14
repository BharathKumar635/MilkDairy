import { Router } from 'express';
import multer from 'multer';
import { AppError } from '../middleware/errorHandler.js';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_SIZE_BYTES,
  UPLOADS_DIR,
  persistUploadedImage,
  validateAndProcessImage,
} from '../services/imageStorageService.js';
import { fetchRemoteImageSecurely } from '../services/remoteImageService.js';

export { UPLOADS_DIR };

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
      cb(new AppError('Only JPEG, PNG, WebP, or GIF images are allowed', 400));
      return;
    }
    cb(null, true);
  },
});

const router = Router();

router.post('/', (req, res, next) => {
  upload.single('image')(req, res, async (err) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        next(
          new AppError(
            `Image file size cannot exceed ${Math.round(MAX_IMAGE_SIZE_BYTES / (1024 * 1024))} MB`,
            400
          )
        );
        return;
      }
      next(err);
      return;
    }

    if (!req.file) {
      next(new AppError('No image file provided', 400));
      return;
    }

    try {
      const stored = await persistUploadedImage({
        buffer: req.file.buffer,
        mimetype: req.file.mimetype,
        originalname: req.file.originalname,
      });

      res.status(201).json({
        status: 'ok',
        message: 'Image uploaded successfully',
        data: stored,
      });
    } catch (storageError) {
      next(storageError);
    }
  });
});

router.post('/from-url', async (req, res, next) => {
  try {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    const returnPreviewBase64 = req.body?.returnPreviewBase64 === true;

    const remote = await fetchRemoteImageSecurely(rawUrl);
    const stored = await persistUploadedImage({
      buffer: remote.buffer,
      mimetype: remote.contentType,
      originalname: remote.filename,
    });

    let previewData = null;
    if (returnPreviewBase64) {
      // Keep preview compact (< 512px) for fast Claude Vision inspection
      const processed = await validateAndProcessImage(remote.buffer, remote.contentType);
      previewData = {
        previewBase64: processed.buffer.toString('base64'),
        previewMimeType: processed.mimetype,
      };
    }

    res.status(201).json({
      status: 'ok',
      message: 'Remote image fetched and stored successfully',
      data: {
        ...stored,
        sourceUrl: remote.finalUrl,
        ...(previewData || {}),
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
