import { Router } from 'express';
import multer from 'multer';
import { AppError } from '../middleware/errorHandler.js';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_SIZE_BYTES,
  UPLOADS_DIR,
  persistUploadedImage,
} from '../services/imageStorageService.js';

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
        next(new AppError('Image file size cannot exceed 5 MB', 400));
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

export default router;
