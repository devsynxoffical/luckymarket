import { PrismaClient } from '@prisma/client';
import { NextFunction, Response, Router } from 'express';
import {
  CloudinaryProvider,
  defaultCloudinaryProvider,
} from '../../config/cloudinary';
import { FirebaseAuthProvider } from '../../config/firebase';
import {
  AuthenticatedRequest,
  createAuthMiddleware,
} from '../../middleware/auth.middleware';
import { AppError } from '../../middleware/error_handler';
import { imageUploadMiddleware } from '../../middleware/upload.middleware';
import { sendSuccess } from '../../utils/api_response';
import { ShopService } from '../shops/shop.service';
import { submitShopVerificationSchema } from '../shops/shop.validation';
import { UserService } from './user.service';
import { updateMyProfileSchema } from './user.validation';

export function createUserRouter(
  prisma: PrismaClient,
  firebaseAuth: FirebaseAuthProvider,
  cloudinary: CloudinaryProvider = defaultCloudinaryProvider,
): Router {
  const router = Router();
  const { requireAuth } = createAuthMiddleware({ prisma, firebaseAuth });
  const userService = new UserService(prisma, firebaseAuth, cloudinary);
  const shopService = new ShopService(prisma);

  router.get(
    '/me/verification',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const data = await shopService.getMyUserVerification(req.authUser.id);
        return sendSuccess(res, data, 'User verification status fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.post(
    '/me/verification',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const input = submitShopVerificationSchema.parse(req.body ?? {});
        const data = await shopService.submitUserVerification(
          req.authUser.id,
          input,
        );
        return sendSuccess(
          res,
          data,
          'Identity verification submitted and pending review',
          201,
        );
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/me',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const profile = await userService.getMyProfile(req.authUser.id);
        return sendSuccess(res, profile, 'User profile fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/me/privacy',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const body = (req.body ?? {}) as Record<string, unknown>;
        return sendSuccess(
          res,
          {
            showCallNumber:
              typeof body.showCallNumber === 'boolean'
                ? body.showCallNumber
                : true,
            showWhatsappNumber:
              typeof body.showWhatsappNumber === 'boolean'
                ? body.showWhatsappNumber
                : true,
            showEmail:
              typeof body.showEmail === 'boolean' ? body.showEmail : false,
            showPersonalInfo:
              typeof body.showPersonalInfo === 'boolean'
                ? body.showPersonalInfo
                : true,
            locationPublic: true,
          },
          'Privacy settings updated',
        );
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/me',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const payload = updateMyProfileSchema.parse(req.body ?? {});
        const updated = await userService.updateMyProfile(
          req.authUser.id,
          payload,
        );
        return sendSuccess(res, updated, 'User profile updated');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.delete(
    '/me',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        await userService.deleteMyAccount(
          req.authUser.id,
          req.authUser.firebaseUid,
        );
        return sendSuccess(res, { deleted: true }, 'Account deleted');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.post(
    '/me/avatar',
    requireAuth,
    imageUploadMiddleware.single('avatar'),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const updated = await userService.uploadAvatar(
          req.authUser.id,
          req.file,
        );
        return sendSuccess(res, updated, 'Profile avatar updated');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.delete(
    '/me/avatar',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const updated = await userService.deleteAvatar(req.authUser.id);
        return sendSuccess(res, updated, 'Profile avatar removed');
      } catch (err) {
        return next(err);
      }
    },
  );

  return router;
}
