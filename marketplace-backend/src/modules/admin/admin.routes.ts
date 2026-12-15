import { PrismaClient, RoleName } from '@prisma/client';
import { NextFunction, Response, Router } from 'express';
import { FirebaseAuthProvider } from '../../config/firebase';
import {
  AuthenticatedRequest,
  createAuthMiddleware,
  requireRole,
} from '../../middleware/auth.middleware';
import { AppError } from '../../middleware/error_handler';
import { sendSuccess } from '../../utils/api_response';
import { runShopSubscriptionChecks } from '../../jobs/subscription_scheduler';
import { ShopService } from '../shops/shop.service';
import { adminReviewShopVerificationSchema } from '../shops/shop.validation';
import { AdminService } from './admin.service';
import {
  adminListingsQuerySchema,
  adminPaginationQuerySchema,
  adminPaymentsQuerySchema,
  adminReportsQuerySchema,
  adminUsersQuerySchema,
  moderateListingSchema,
  resolveReportSchema,
  updateUserRolesSchema,
  updateUserStatusSchema,
  verifyPaymentSchema,
} from './admin.validation';

export function createAdminRouter(
  prisma: PrismaClient,
  firebaseAuth: FirebaseAuthProvider,
): Router {
  const router = Router();
  const { requireAuth } = createAuthMiddleware({ prisma, firebaseAuth });
  const service = new AdminService(prisma);

  router.get(
    '/health',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    (req: AuthenticatedRequest, res: Response) => {
      return sendSuccess(
        res,
        {
          authorized: true,
          adminId: req.authUser?.id,
          roles: req.authUser?.roles ?? [],
        },
        'Admin access granted',
      );
    },
  );

  router.get(
    '/dashboard',
    requireAuth,
    requireRole(RoleName.MODERATOR, RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const stats = await service.getDashboardStats();
        return sendSuccess(res, stats, 'Dashboard stats fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/listings',
    requireAuth,
    requireRole(RoleName.MODERATOR, RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const query = adminListingsQuerySchema.parse(req.query);
        const result = await service.listListings(query);
        return sendSuccess(res, result, 'Admin listings fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/listings/:id/moderate',
    requireAuth,
    requireRole(RoleName.MODERATOR, RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const payload = moderateListingSchema.parse(req.body ?? {});
        const updated = await service.moderateListing(
          String(req.params.id),
          req.authUser.id,
          payload,
        );
        return sendSuccess(res, updated, 'Listing moderated');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/users',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const query = adminUsersQuerySchema.parse(req.query);
        const result = await service.listUsers(query);
        return sendSuccess(res, result, 'Admin users fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/users/:id/status',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const payload = updateUserStatusSchema.parse(req.body ?? {});
        const updated = await service.updateUserStatus(
          String(req.params.id),
          req.authUser.id,
          req.authUser.roles,
          payload,
        );
        return sendSuccess(res, updated, 'User status updated');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/users/:id/roles',
    requireAuth,
    requireRole(RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const payload = updateUserRolesSchema.parse(req.body ?? {});
        const updated = await service.updateUserRoles(
          String(req.params.id),
          req.authUser.id,
          payload,
        );
        return sendSuccess(res, updated, 'User roles updated');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/reports/listings',
    requireAuth,
    requireRole(RoleName.MODERATOR, RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const query = adminReportsQuerySchema.parse(req.query);
        const result = await service.listListingReports(query);
        return sendSuccess(res, result, 'Listing reports fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/reports/listings/:id',
    requireAuth,
    requireRole(RoleName.MODERATOR, RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const payload = resolveReportSchema.parse(req.body ?? {});
        const updated = await service.resolveListingReport(
          String(req.params.id),
          req.authUser.id,
          payload,
        );
        return sendSuccess(res, updated, 'Listing report updated');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/reports/users',
    requireAuth,
    requireRole(RoleName.MODERATOR, RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const query = adminReportsQuerySchema.parse(req.query);
        const result = await service.listUserReports(query);
        return sendSuccess(res, result, 'User reports fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/reports/users/:id',
    requireAuth,
    requireRole(RoleName.MODERATOR, RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const payload = resolveReportSchema.parse(req.body ?? {});
        const updated = await service.resolveUserReport(
          String(req.params.id),
          req.authUser.id,
          payload,
        );
        return sendSuccess(res, updated, 'User report updated');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/payments',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const query = adminPaymentsQuerySchema.parse(req.query);
        const result = await service.listPayments(query);
        return sendSuccess(res, result, 'Admin payments fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/payments/:id',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const payload = verifyPaymentSchema.parse(req.body ?? {});
        const updated = await service.verifyPayment(
          String(req.params.id),
          req.authUser.id,
          payload,
        );
        return sendSuccess(res, updated, 'Payment verification updated');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.post(
    '/subscriptions/check-expiry',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const summary = await runShopSubscriptionChecks(prisma);
        return sendSuccess(res, summary, 'Subscription expiry checks completed');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/shops/:id/verification',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const shopService = new ShopService(prisma);
        const data = await shopService.adminGetShopVerification(
          String(req.params.id),
        );
        return sendSuccess(res, data, 'Shop verification documents fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/shops/:id/verification',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const input = adminReviewShopVerificationSchema.parse(req.body ?? {});
        const shopService = new ShopService(prisma);
        const updated = await shopService.adminReviewShopVerification(
          String(req.params.id),
          req.authUser.id,
          input,
        );
        return sendSuccess(
          res,
          { shop: updated },
          'Shop identity verification updated',
        );
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/users/:id/verification',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const shopService = new ShopService(prisma);
        const data = await shopService.adminGetUserVerification(
          String(req.params.id),
        );
        return sendSuccess(res, data, 'User verification documents fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/users/:id/verification',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const input = adminReviewShopVerificationSchema.parse(req.body ?? {});
        const shopService = new ShopService(prisma);
        const updated = await shopService.adminReviewUserVerification(
          String(req.params.id),
          req.authUser.id,
          input,
        );
        return sendSuccess(
          res,
          { user: updated },
          'User identity verification updated',
        );
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/logs',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const query = adminPaginationQuerySchema.parse(req.query);
        const result = await service.listAdminLogs(query.page, query.limit);
        return sendSuccess(res, result, 'Admin logs fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  return router;
}
