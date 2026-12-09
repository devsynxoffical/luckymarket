import { PrismaClient } from '@prisma/client';
import { NextFunction, Response, Router } from 'express';
import { CloudinaryProvider } from '../../config/cloudinary';
import { FirebaseAuthProvider } from '../../config/firebase';
import {
  AuthenticatedRequest,
  createAuthMiddleware,
} from '../../middleware/auth.middleware';
import { AppError } from '../../middleware/error_handler';
import {
  imageUploadMiddleware,
  MAX_LISTING_IMAGES,
  videoUploadMiddleware,
} from '../../middleware/upload.middleware';
import { sendSuccess } from '../../utils/api_response';
import { ListingImageService } from './listing_image.service';
import {
  reorderListingImagesSchema,
  uploadListingImagesBodySchema,
  uploadListingVideoBodySchema,
} from './listing_image.validation';

export function createListingImageRouter(
  prisma: PrismaClient,
  firebaseAuth: FirebaseAuthProvider,
  cloudinary: CloudinaryProvider,
): Router {
  const router = Router();
  const { requireAuth } = createAuthMiddleware({ prisma, firebaseAuth });
  const listingImageService = new ListingImageService(prisma, cloudinary);

  router.post(
    '/:id/images',
    requireAuth,
    imageUploadMiddleware.array('images', MAX_LISTING_IMAGES),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const files = (req.files as Express.Multer.File[] | undefined) ?? [];
        const body = uploadListingImagesBodySchema.parse(req.body ?? {});
        const created = await listingImageService.uploadImages(
          String(req.params.id),
          req.authUser.id,
          files,
          body.mainIndex,
        );
        return sendSuccess(res, created, 'Listing images uploaded', 201);
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/:id/images/reorder',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const payload = reorderListingImagesSchema.parse(req.body ?? {});
        const updated = await listingImageService.reorderImages(
          String(req.params.id),
          req.authUser.id,
          payload,
        );
        return sendSuccess(res, updated, 'Listing images reordered');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.delete(
    '/:id/images/:imageId',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const result = await listingImageService.deleteImage(
          String(req.params.id),
          String(req.params.imageId),
          req.authUser.id,
        );
        return sendSuccess(res, result, 'Listing image deleted');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.post(
    '/:id/video',
    requireAuth,
    videoUploadMiddleware.single('video'),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const body = uploadListingVideoBodySchema.parse(req.body ?? {});
        const updated = await listingImageService.uploadVideo(
          String(req.params.id),
          req.authUser.id,
          req.file,
          body.durationSeconds,
        );
        return sendSuccess(res, updated, 'Listing video uploaded', 201);
      } catch (err) {
        return next(err);
      }
    },
  );

  router.delete(
    '/:id/video',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const result = await listingImageService.deleteVideo(
          String(req.params.id),
          req.authUser.id,
        );
        return sendSuccess(res, result, 'Listing video deleted');
      } catch (err) {
        return next(err);
      }
    },
  );

  return router;
}
