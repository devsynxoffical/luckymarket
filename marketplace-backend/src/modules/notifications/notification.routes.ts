import { PrismaClient } from '@prisma/client';
import { NextFunction, Response, Router } from 'express';
import {
  FirebaseAuthProvider,
  FirebaseMessagingProvider,
} from '../../config/firebase';
import {
  AuthenticatedRequest,
  createAuthMiddleware,
} from '../../middleware/auth.middleware';
import { AppError } from '../../middleware/error_handler';
import { sendSuccess } from '../../utils/api_response';
import { NotificationService } from './notification.service';
import {
  listNotificationsQuerySchema,
  registerDeviceTokenSchema,
  removeDeviceTokenSchema,
} from './notification.validation';

export function createNotificationRouter(
  prisma: PrismaClient,
  firebaseAuth: FirebaseAuthProvider,
  messaging: FirebaseMessagingProvider,
): Router {
  const router = Router();
  const { requireAuth } = createAuthMiddleware({ prisma, firebaseAuth });
  const notificationService = new NotificationService(prisma, messaging);

  router.post(
    '/device-token',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const payload = registerDeviceTokenSchema.parse(req.body ?? {});
        const tokenRecord = await notificationService.registerDeviceToken(
          req.authUser.id,
          payload,
        );
        return sendSuccess(res, tokenRecord, 'Device token registered', 201);
      } catch (err) {
        return next(err);
      }
    },
  );

  router.delete(
    '/device-token',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const payload = removeDeviceTokenSchema.parse(req.body ?? {});
        const result = await notificationService.removeDeviceToken(
          req.authUser.id,
          payload.token,
        );
        return sendSuccess(res, result, 'Device token removed');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const query = listNotificationsQuerySchema.parse(req.query);
        const result = await notificationService.listNotifications(
          req.authUser.id,
          query,
        );
        return sendSuccess(res, result, 'Notifications fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/:id/read',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const updated = await notificationService.markAsRead(
          req.authUser.id,
          String(req.params.id),
        );
        return sendSuccess(res, updated, 'Notification marked as read');
      } catch (err) {
        return next(err);
      }
    },
  );

  return router;
}
