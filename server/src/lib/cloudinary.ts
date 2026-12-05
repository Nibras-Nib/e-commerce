import { randomUUID } from 'node:crypto';

import { v2 as cloudinary } from 'cloudinary';
import type { UploadApiErrorResponse, UploadApiResponse } from 'cloudinary';

import { env } from '../config/env.js';
import { AppError } from './errors.js';

cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure: true,
});

/** Formats Cloudinary accepts for product photos; anything else is refused on its side too. */
const ALLOWED_IMAGE_FORMATS = ['jpg', 'jpeg', 'png', 'webp'];

export type UploadedImage = {
  publicId: string;
  version: number;
  secureUrl: string;
  width: number;
  height: number;
  bytes: number;
  format: string;
};

function uploadFailed(cause: unknown): AppError {
  return new AppError('The photo could not be uploaded. Please try again.', 502, 'UPLOAD_FAILED', {
    cause,
  });
}

/**
 * Uploads one product photo from memory. It lands in `<root>/products/<productId>` in the Media
 * Library (dynamic folders use `asset_folder`), under a public ID the server picks, so an upload
 * can never overwrite another file. See docs/cloudinary.md.
 */
export async function uploadProductImage(
  buffer: Buffer,
  productId: string,
): Promise<UploadedImage> {
  const result = await new Promise<UploadApiResponse>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        resource_type: 'image',
        asset_folder: `${env.CLOUDINARY_ROOT_FOLDER}/products/${productId}`,
        public_id: `jewelt/products/${productId}/${randomUUID()}`,
        allowed_formats: ALLOWED_IMAGE_FORMATS,
        overwrite: false,
      },
      (error?: UploadApiErrorResponse, response?: UploadApiResponse) => {
        if (error || !response) {
          reject(uploadFailed(error));
          return;
        }
        resolve(response);
      },
    );
    stream.end(buffer);
  });

  return {
    publicId: result.public_id,
    version: result.version,
    secureUrl: result.secure_url,
    width: result.width,
    height: result.height,
    bytes: result.bytes,
    format: result.format,
  };
}

/**
 * Deletes a photo from Cloudinary and clears it from the CDN cache. Never throws: the database row
 * is already gone, so a failure only leaves a stray file, which is logged for manual cleanup.
 */
export async function destroyProductImage(publicId: string): Promise<void> {
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: 'image', invalidate: true });
  } catch (error) {
    console.error(`Cloudinary: could not delete ${publicId}; remove it by hand.`, error);
  }
}
