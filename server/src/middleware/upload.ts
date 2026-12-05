import { MEDIA_IMAGE_TYPES, MEDIA_MAX_BYTES } from '@ecommerce/shared';
import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';

import { ValidationError } from '../lib/errors.js';

const ACCEPTED_TYPES = new Set<string>(MEDIA_IMAGE_TYPES);

const imageUpload = multer({
  // The file stays in memory only until it's streamed to Cloudinary; nothing touches the disk.
  storage: multer.memoryStorage(),
  limits: { fileSize: MEDIA_MAX_BYTES, files: 1, fields: 5, fieldSize: 1024 },
  fileFilter(_req, file, callback) {
    if (!ACCEPTED_TYPES.has(file.mimetype)) {
      callback(new ValidationError([{ path: 'file', message: 'Upload a JPG, PNG or WebP photo' }]));
      return;
    }
    callback(null, true);
  },
}).single('file');

/**
 * Parses a multipart upload with one photo in the `file` field (and its `alt` text) into
 * `req.file` and `req.body`. Size and count limits are multer errors, mapped by the error handler.
 */
export function uploadImage(req: Request, res: Response, next: NextFunction): void {
  imageUpload(req, res, (error: unknown) => {
    if (error) {
      next(error);
      return;
    }
    if (!req.file) {
      next(new ValidationError([{ path: 'file', message: 'Choose a photo to upload' }]));
      return;
    }
    next();
  });
}
