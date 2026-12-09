import crypto from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import {
  CloudinaryProvider,
  CloudinaryUploadResult,
} from '../../config/cloudinary';
import { AppError } from '../../middleware/error_handler';
import {
  MAX_LISTING_IMAGES,
  MAX_VIDEO_DURATION_SECONDS,
  validateUploadedImageFile,
  validateUploadedVideoFile,
} from '../../middleware/upload.middleware';
import { ReorderListingImagesInput } from './listing_image.validation';

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class ListingImageService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly cloudinary: CloudinaryProvider,
  ) {}

  private async verifyListingOwnership(listingId: string, actorUserId: string) {
    if (!uuidRegex.test(listingId)) {
      throw new AppError(400, 'Invalid listing ID');
    }

    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      select: {
        id: true,
        sellerId: true,
        deletedAt: true,
        images: {
          orderBy: { sortOrder: 'asc' },
          select: {
            id: true,
            url: true,
            publicId: true,
            sortOrder: true,
            isMain: true,
          },
        },
      },
    });

    if (!listing || listing.deletedAt !== null) {
      throw new AppError(404, 'Listing not found');
    }

    if (listing.sellerId !== actorUserId) {
      throw new AppError(
        403,
        'Forbidden: only the listing owner can manage images',
      );
    }

    return listing;
  }

  private async cleanupCloudinaryAssets(
    assets: Array<{ publicId: string }>,
  ): Promise<void> {
    if (assets.length === 0) return;
    await Promise.allSettled(
      assets.map((asset) => this.cloudinary.deleteImage(asset.publicId)),
    );
  }

  async uploadImages(
    listingId: string,
    actorUserId: string,
    files: Express.Multer.File[],
    mainIndex?: number,
  ) {
    if (!files || files.length === 0) {
      throw new AppError(400, 'At least one image file is required');
    }

    for (const file of files) {
      validateUploadedImageFile(file);
    }

    const listing = await this.verifyListingOwnership(listingId, actorUserId);

    if (listing.images.length + files.length > MAX_LISTING_IMAGES) {
      throw new AppError(
        400,
        `Maximum ${MAX_LISTING_IMAGES} images allowed per listing (current: ${listing.images.length})`,
      );
    }

    if (mainIndex !== undefined && mainIndex >= files.length) {
      throw new AppError(
        400,
        'mainIndex must reference one of the uploaded files',
      );
    }

    const uploaded: CloudinaryUploadResult[] = [];
    try {
      for (const file of files) {
        const result = await this.cloudinary.uploadImage(file.buffer, {
          folder: `lakki-market/listings/${listingId}`,
          publicId: crypto.randomUUID(),
        });
        uploaded.push(result);
      }
    } catch (err) {
      await this.cleanupCloudinaryAssets(uploaded);
      throw err;
    }

    try {
      const createdImages = await this.prisma.$transaction(async (tx) => {
        const existingPublicIds = new Set(
          listing.images.map((img) => img.publicId),
        );
        for (const asset of uploaded) {
          if (existingPublicIds.has(asset.publicId)) {
            throw new AppError(409, 'Duplicate image public ID detected');
          }
          existingPublicIds.add(asset.publicId);
        }

        const shouldSetNewMain =
          mainIndex !== undefined || listing.images.length === 0;
        const targetMainIdx = mainIndex ?? 0;

        if (shouldSetNewMain && listing.images.length > 0) {
          await tx.listingImage.updateMany({
            where: { listingId },
            data: { isMain: false },
          });
        }

        const baseOrder =
          listing.images.length > 0
            ? Math.max(...listing.images.map((i) => i.sortOrder)) + 1
            : 0;

        const created = [];
        for (let i = 0; i < uploaded.length; i++) {
          const item = await tx.listingImage.create({
            data: {
              listingId,
              url: uploaded[i].url,
              publicId: uploaded[i].publicId,
              sortOrder: baseOrder + i,
              isMain: shouldSetNewMain ? i === targetMainIdx : false,
            },
          });
          created.push(item);
        }

        return created;
      });

      return createdImages;
    } catch (err) {
      await this.cleanupCloudinaryAssets(uploaded);
      throw err;
    }
  }

  async reorderImages(
    listingId: string,
    actorUserId: string,
    input: ReorderListingImagesInput,
  ) {
    const listing = await this.verifyListingOwnership(listingId, actorUserId);

    if (listing.images.length === 0) {
      throw new AppError(400, 'Listing has no images to reorder');
    }

    const uniqueIds = new Set(input.imageIds);
    if (uniqueIds.size !== input.imageIds.length) {
      throw new AppError(400, 'imageIds contains duplicate IDs');
    }

    const existingIds = new Set(listing.images.map((img) => img.id));
    if (
      uniqueIds.size !== existingIds.size ||
      input.imageIds.some((id) => !existingIds.has(id))
    ) {
      throw new AppError(
        400,
        'imageIds must include every image belonging to this listing',
      );
    }

    const resolvedMainId = input.mainImageId ?? input.imageIds[0];
    if (!existingIds.has(resolvedMainId)) {
      throw new AppError(
        400,
        'mainImageId must belong to this listing',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = [];
      for (let i = 0; i < input.imageIds.length; i++) {
        const id = input.imageIds[i];
        const row = await tx.listingImage.update({
          where: { id },
          data: {
            sortOrder: i,
            isMain: id === resolvedMainId,
          },
        });
        updated.push(row);
      }
      return updated;
    });
  }

  async deleteImage(listingId: string, imageId: string, actorUserId: string) {
    if (!uuidRegex.test(imageId)) {
      throw new AppError(400, 'Invalid image ID');
    }

    const listing = await this.verifyListingOwnership(listingId, actorUserId);
    const target = listing.images.find((img) => img.id === imageId);
    if (!target) {
      throw new AppError(404, 'Listing image not found');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.listingImage.delete({
        where: { id: imageId },
      });

      const remaining = listing.images
        .filter((img) => img.id !== imageId)
        .sort((a, b) => a.sortOrder - b.sortOrder);

      if (target.isMain && remaining.length > 0) {
        await tx.listingImage.update({
          where: { id: remaining[0].id },
          data: { isMain: true },
        });
      }
    });

    try {
      await this.cloudinary.deleteImage(target.publicId);
    } catch {
      // DB record is already safely removed; Cloudinary cleanup failure is non-fatal.
    }

    return { deleted: true, imageId };
  }

  async uploadVideo(
    listingId: string,
    actorUserId: string,
    file: Express.Multer.File | undefined,
    durationSeconds?: number,
  ) {
    if (!this.cloudinary.uploadVideo || !this.cloudinary.deleteVideo) {
      throw new AppError(503, 'Cloudinary video service is not configured');
    }
    if (!file) {
      throw new AppError(400, 'Video file is required');
    }
    if (
      durationSeconds !== undefined &&
      durationSeconds > MAX_VIDEO_DURATION_SECONDS
    ) {
      throw new AppError(
        400,
        `Video duration cannot exceed ${MAX_VIDEO_DURATION_SECONDS} seconds (2 minutes)`,
      );
    }

    validateUploadedVideoFile(file);

    if (!uuidRegex.test(listingId)) {
      throw new AppError(400, 'Invalid listing ID');
    }

    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      select: {
        id: true,
        sellerId: true,
        deletedAt: true,
        videoPublicId: true,
      },
    });

    if (!listing || listing.deletedAt !== null) {
      throw new AppError(404, 'Listing not found');
    }
    if (listing.sellerId !== actorUserId) {
      throw new AppError(
        403,
        'Forbidden: only the listing owner can upload a video',
      );
    }

    const uploaded = await this.cloudinary.uploadVideo(file.buffer, {
      folder: `lakki-market/listings/${listingId}/videos`,
      publicId: crypto.randomUUID(),
    });

    try {
      const updated = await this.prisma.listing.update({
        where: { id: listingId },
        data: {
          videoUrl: uploaded.url,
          videoPublicId: uploaded.publicId,
        },
        select: {
          id: true,
          videoUrl: true,
          videoPublicId: true,
        },
      });

      if (
        listing.videoPublicId &&
        listing.videoPublicId !== uploaded.publicId
      ) {
        try {
          await this.cloudinary.deleteVideo(listing.videoPublicId);
        } catch {
          // Old video cleanup failure is non-fatal.
        }
      }

      return updated;
    } catch (err) {
      try {
        await this.cloudinary.deleteVideo(uploaded.publicId);
      } catch {
        // Ignore rollback failure.
      }
      throw err;
    }
  }

  async deleteVideo(listingId: string, actorUserId: string) {
    if (!uuidRegex.test(listingId)) {
      throw new AppError(400, 'Invalid listing ID');
    }

    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      select: {
        id: true,
        sellerId: true,
        deletedAt: true,
        videoPublicId: true,
      },
    });

    if (!listing || listing.deletedAt !== null) {
      throw new AppError(404, 'Listing not found');
    }
    if (listing.sellerId !== actorUserId) {
      throw new AppError(
        403,
        'Forbidden: only the listing owner can delete the video',
      );
    }

    await this.prisma.listing.update({
      where: { id: listingId },
      data: {
        videoUrl: null,
        videoPublicId: null,
      },
    });

    if (listing.videoPublicId && this.cloudinary.deleteVideo) {
      try {
        await this.cloudinary.deleteVideo(listing.videoPublicId);
      } catch {
        // Non-fatal cleanup.
      }
    }

    return { deleted: true, listingId };
  }
}
