import { PrismaClient, RoleName } from '@prisma/client';
import { NextFunction, Request, Response, Router } from 'express';
import { FirebaseAuthProvider } from '../../config/firebase';
import {
  AuthenticatedRequest,
  createAuthMiddleware,
  requireRole,
} from '../../middleware/auth.middleware';
import { AppError } from '../../middleware/error_handler';
import { sendSuccess } from '../../utils/api_response';
import { SettingService } from './setting.service';
import { upsertAppSettingSchema } from './setting.validation';

export function createSettingRouter(
  prisma: PrismaClient,
  firebaseAuth: FirebaseAuthProvider,
): Router {
  const router = Router();
  const { requireAuth } = createAuthMiddleware({ prisma, firebaseAuth });
  const service = new SettingService(prisma);

  router.get(
    '/public',
    async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const settings = await service.getPublicSettings();
        return sendSuccess(res, settings, 'Public app settings fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const settings = await service.listAllSettings();
        return sendSuccess(res, settings, 'All app settings fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.put(
    '/:key',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const payload = upsertAppSettingSchema.parse(req.body ?? {});
        const updated = await service.upsertSetting(
          String(req.params.key),
          req.authUser.id,
          payload,
        );
        return sendSuccess(res, updated, 'App setting updated');
      } catch (err) {
        return next(err);
      }
    },
  );

  return router;
}
