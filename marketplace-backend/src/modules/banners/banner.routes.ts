import { PrismaClient, RoleName } from '@prisma/client';
import { NextFunction, Response, Router } from 'express';
import { CloudinaryProvider } from '../../config/cloudinary';
import { FirebaseAuthProvider } from '../../config/firebase';
import {
  AuthenticatedRequest,
  createAuthMiddleware,
  requireRole,
} from '../../middleware/auth.middleware';
import { sendSuccess } from '../../utils/api_response';
import { BannerService } from './banner.service';
import { createBannerSchema, updateBannerSchema } from './banner.validation';

export function createBannerRouter(
  prisma: PrismaClient,
  firebaseAuth: FirebaseAuthProvider,
  cloudinary?: CloudinaryProvider,
): Router {
  const router = Router();
  const { requireAuth } = createAuthMiddleware({ prisma, firebaseAuth });
  const bannerService = new BannerService(prisma, cloudinary);

  router.get('/', async (_req, res, next) => {
    try {
      const banners = await bannerService.listActiveBanners();
      return sendSuccess(res, { banners }, 'Active banners fetched successfully');
    } catch (err) {
      return next(err);
    }
  });

  router.get(
    '/admin',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const banners = await bannerService.listAllBanners();
        return sendSuccess(res, { banners }, 'All banners fetched successfully');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.post(
    '/',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const input = createBannerSchema.parse(req.body);
        const banner = await bannerService.createBanner(
          input,
          req.authUser?.id,
        );
        return sendSuccess(res, { banner }, 'Banner created successfully', 201);
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/:id',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const input = updateBannerSchema.parse(req.body);
        const banner = await bannerService.updateBanner(
          String(req.params.id),
          input,
          req.authUser?.id,
        );
        return sendSuccess(res, { banner }, 'Banner updated successfully');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.delete(
    '/:id',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const result = await bannerService.deleteBanner(
          String(req.params.id),
          req.authUser?.id,
        );
        return sendSuccess(res, result, 'Banner deleted successfully');
      } catch (err) {
        return next(err);
      }
    },
  );

  return router;
}
