import { v2 as cloudinary } from 'cloudinary';
import { AppError } from '../middleware/error_handler';
import { env } from './env';

export interface CloudinaryUploadOptions {
  folder: string;
  publicId: string;
}

export interface CloudinaryUploadResult {
  url: string;
  publicId: string;
}

export interface CloudinaryProvider {
  isConfigured(): boolean;
  uploadImage(
    buffer: Buffer,
    options: CloudinaryUploadOptions,
  ): Promise<CloudinaryUploadResult>;
  deleteImage(publicId: string): Promise<void>;
  uploadVideo?(
    buffer: Buffer,
    options: CloudinaryUploadOptions,
  ): Promise<CloudinaryUploadResult>;
  deleteVideo?(publicId: string): Promise<void>;
}

let configured = false;

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    env.CLOUDINARY_CLOUD_NAME &&
      env.CLOUDINARY_API_KEY &&
      env.CLOUDINARY_API_SECRET,
  );
}

function ensureCloudinaryConfigured(): void {
  if (!isCloudinaryConfigured()) {
    throw new AppError(
      503,
      'Cloudinary image storage is not configured on the server',
    );
  }
  if (!configured) {
    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
      secure: true,
    });
    configured = true;
  }
}

export async function uploadImageToCloudinary(
  buffer: Buffer,
  options: CloudinaryUploadOptions,
): Promise<CloudinaryUploadResult> {
  ensureCloudinaryConfigured();

  return new Promise<CloudinaryUploadResult>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: options.folder,
        public_id: options.publicId,
        resource_type: 'image',
        overwrite: false,
        unique_filename: false,
        transformation: [{ quality: 'auto', fetch_format: 'auto' }],
      },
      (error, result) => {
        if (error || !result) {
          return reject(
            new AppError(
              502,
              `Image upload to Cloudinary failed: ${error?.message ?? 'Unknown error'}`,
            ),
          );
        }
        return resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      },
    );

    stream.end(buffer);
  });
}

export async function deleteImageFromCloudinary(publicId: string): Promise<void> {
  if (!isCloudinaryConfigured() || !publicId) return;
  ensureCloudinaryConfigured();
  await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
}

export async function uploadVideoToCloudinary(
  buffer: Buffer,
  options: CloudinaryUploadOptions,
): Promise<CloudinaryUploadResult> {
  ensureCloudinaryConfigured();

  return new Promise<CloudinaryUploadResult>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: options.folder,
        public_id: options.publicId,
        resource_type: 'video',
        overwrite: false,
        unique_filename: false,
      },
      (error, result) => {
        if (error || !result) {
          return reject(
            new AppError(
              502,
              `Video upload to Cloudinary failed: ${error?.message ?? 'Unknown error'}`,
            ),
          );
        }
        return resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      },
    );

    stream.end(buffer);
  });
}

export async function deleteVideoFromCloudinary(publicId: string): Promise<void> {
  if (!isCloudinaryConfigured() || !publicId) return;
  ensureCloudinaryConfigured();
  await cloudinary.uploader.destroy(publicId, { resource_type: 'video' });
}

export const defaultCloudinaryProvider: CloudinaryProvider = {
  isConfigured: isCloudinaryConfigured,
  uploadImage: uploadImageToCloudinary,
  deleteImage: deleteImageFromCloudinary,
  uploadVideo: uploadVideoToCloudinary,
  deleteVideo: deleteVideoFromCloudinary,
};
