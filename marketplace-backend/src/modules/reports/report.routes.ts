import { PrismaClient, ReportReason } from '@prisma/client';
import { NextFunction, Response, Router } from 'express';
import { z } from 'zod';
import { FirebaseAuthProvider } from '../../config/firebase';
import {
  AuthenticatedRequest,
  createAuthMiddleware,
} from '../../middleware/auth.middleware';
import { AppError } from '../../middleware/error_handler';
import { sendSuccess } from '../../utils/api_response';
import { ReportAndBlockService } from './report.service';
import {
  blockUserSchema,
  reportListingSchema,
  reportUserSchema,
} from './report.validation';

export function createReportRouter(
  prisma: PrismaClient,
  firebaseAuth: FirebaseAuthProvider,
): Router {
  const router = Router();
  const { requireAuth } = createAuthMiddleware({ prisma, firebaseAuth });
  const service = new ReportAndBlockService(prisma);

  router.get(
    '/blocks',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const items = await service.listBlockedUsers(req.authUser.id);
        return sendSuccess(res, items, 'Blocked users fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.post(
    '/blocks',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const payload = blockUserSchema.parse(req.body ?? {});
        const block = await service.blockUser(req.authUser.id, payload.userId);
        return sendSuccess(res, block, 'User blocked', 201);
      } catch (err) {
        return next(err);
      }
    },
  );

  router.delete(
    '/blocks/:userId',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const result = await service.unblockUser(
          req.authUser.id,
          String(req.params.userId),
        );
        return sendSuccess(res, result, 'User unblocked');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.post(
    '/users',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const payload = reportUserSchema.parse(req.body ?? {});
        const report = await service.reportUser(req.authUser.id, payload);
        return sendSuccess(res, report, 'User report submitted', 201);
      } catch (err) {
        return next(err);
      }
    },
  );

  router.post(
    '/listings',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const payload = reportListingSchema.parse(req.body ?? {});
        const report = await service.reportListing(req.authUser.id, payload);
        return sendSuccess(res, report, 'Listing report submitted', 201);
      } catch (err) {
        return next(err);
      }
    },
  );

  const reportShopSchema = z
    .object({
      shopId: z.string().uuid(),
      reason: z.nativeEnum(ReportReason).optional().default(ReportReason.OTHER),
      details: z.string().trim().max(1000).optional(),
    })
    .strict();

  router.post(
    '/shops',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const payload = reportShopSchema.parse(req.body ?? {});
        const shop = await prisma.shop.findUnique({
          where: { id: payload.shopId },
          select: { id: true, ownerId: true },
        });
        if (!shop) {
          throw new AppError(404, 'Shop not found');
        }
        if (shop.ownerId === req.authUser.id) {
          throw new AppError(400, 'You cannot report your own shop');
        }
        const created = await prisma.shopReport.create({
          data: {
            shopId: payload.shopId,
            reporterId: req.authUser.id,
            reason: payload.reason,
            details: payload.details ?? null,
          },
        });
        return sendSuccess(res, created, 'Shop report submitted', 201);
      } catch (err) {
        return next(err);
      }
    },
  );

  return router;
}
