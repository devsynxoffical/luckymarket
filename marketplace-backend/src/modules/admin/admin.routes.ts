import { PrismaClient, RoleName } from '@prisma/client';
import { NextFunction, Response, Router } from 'express';
import { CloudinaryProvider } from '../../config/cloudinary';
import {
  FirebaseAuthProvider,
  FirebaseMessagingProvider,
} from '../../config/firebase';
import { runShopSubscriptionChecks } from '../../jobs/subscription_scheduler';
import {
  AuthenticatedRequest,
  createAuthMiddleware,
  requireRole,
} from '../../middleware/auth.middleware';
import { AppError } from '../../middleware/error_handler';
import { sendSuccess } from '../../utils/api_response';
import { ShopService } from '../shops/shop.service';
import { adminReviewShopVerificationSchema } from '../shops/shop.validation';
import { AdminService } from './admin.service';
import {
  adminListingsQuerySchema,
  adminLogsQuerySchema,
  adminPaymentsQuerySchema,
  adminPromotionsQuerySchema,
  adminReferralsQuerySchema,
  adminReportsQuerySchema,
  adminReviewsQuerySchema,
  adminShopsQuerySchema,
  adminUpdateListingSchema,
  adminUpdatePromotionSchema,
  adminUpdateReferralSchema,
  adminUpdateShopSubscriptionSchema,
  adminUsersQuerySchema,
  adminVerificationsQuerySchema,
  broadcastNotificationSchema,
  bulkModerateListingsSchema,
  moderateListingSchema,
  resolveReportSchema,
  updateUserQuotaSchema,
  updateUserRolesSchema,
  updateUserStatusSchema,
  verifyPaymentSchema,
} from './admin.validation';

export function createAdminRouter(
  prisma: PrismaClient,
  firebaseAuth: FirebaseAuthProvider,
  firebaseMessaging?: FirebaseMessagingProvider,
  cloudinary?: CloudinaryProvider,
): Router {
  const router = Router();
  const { requireAuth } = createAuthMiddleware({ prisma, firebaseAuth });
  const service = new AdminService(prisma, firebaseMessaging, cloudinary);

  router.get(
    '/health',
    requireAuth,
    requireRole(RoleName.MODERATOR, RoleName.ADMIN, RoleName.SUPER_ADMIN),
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

  // -------------------------------------------------------------------------
  // Listings Moderation & Management
  // -------------------------------------------------------------------------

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

  router.post(
    '/listings/bulk-moderate',
    requireAuth,
    requireRole(RoleName.MODERATOR, RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const payload = bulkModerateListingsSchema.parse(req.body ?? {});
        const result = await service.bulkModerateListings(
          req.authUser.id,
          payload,
        );
        return sendSuccess(res, result, 'Bulk listing moderation completed');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/listings/:id',
    requireAuth,
    requireRole(RoleName.MODERATOR, RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const detail = await service.getListingDetail(String(req.params.id));
        return sendSuccess(res, detail, 'Admin listing detail fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/listings/:id',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const payload = adminUpdateListingSchema.parse(req.body ?? {});
        const updated = await service.adminUpdateListing(
          String(req.params.id),
          req.authUser.id,
          payload,
        );
        return sendSuccess(res, updated, 'Listing updated by admin');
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

  router.delete(
    '/listings/:id',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const result = await service.adminDeleteListing(
          String(req.params.id),
          req.authUser.id,
        );
        return sendSuccess(res, result, 'Listing deleted by admin');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.delete(
    '/listings/:id/images/:imageId',
    requireAuth,
    requireRole(RoleName.MODERATOR, RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const result = await service.adminDeleteListingImage(
          String(req.params.id),
          String(req.params.imageId),
          req.authUser.id,
        );
        return sendSuccess(res, result, 'Listing image removed by admin');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.delete(
    '/listings/:id/video',
    requireAuth,
    requireRole(RoleName.MODERATOR, RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const result = await service.adminDeleteListingVideo(
          String(req.params.id),
          req.authUser.id,
        );
        return sendSuccess(res, result, 'Listing video removed by admin');
      } catch (err) {
        return next(err);
      }
    },
  );

  // -------------------------------------------------------------------------
  // Users Management
  // -------------------------------------------------------------------------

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

  router.get(
    '/users/:id',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const detail = await service.getUserDetail(String(req.params.id));
        return sendSuccess(res, detail, 'Admin user detail fetched');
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
    '/users/:id/quota',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const payload = updateUserQuotaSchema.parse(req.body ?? {});
        const updated = await service.updateUserQuota(
          String(req.params.id),
          req.authUser.id,
          payload,
        );
        return sendSuccess(res, updated, 'User quota updated');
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

  router.delete(
    '/users/:id',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const result = await service.adminDeleteUser(
          String(req.params.id),
          req.authUser.id,
          req.authUser.roles,
        );
        return sendSuccess(res, result, 'User deleted by admin');
      } catch (err) {
        return next(err);
      }
    },
  );

  // -------------------------------------------------------------------------
  // Shops & Subscriptions Management
  // -------------------------------------------------------------------------

  router.get(
    '/shops',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const query = adminShopsQuerySchema.parse(req.query);
        const result = await service.listShops(query);
        return sendSuccess(res, result, 'Admin shops fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/shops/:id',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const detail = await service.getShopDetail(String(req.params.id));
        return sendSuccess(res, detail, 'Admin shop detail fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/shops/:id/subscription',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const payload = adminUpdateShopSubscriptionSchema.parse(req.body ?? {});
        const updated = await service.updateShopSubscription(
          String(req.params.id),
          req.authUser.id,
          payload,
        );
        return sendSuccess(res, updated, 'Shop subscription updated');
      } catch (err) {
        return next(err);
      }
    },
  );

  // -------------------------------------------------------------------------
  // KYC Verifications (Queues & Single Review)
  // -------------------------------------------------------------------------

  router.get(
    '/verifications/shops',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const query = adminVerificationsQuerySchema.parse(req.query);
        const result = await service.listShopVerifications(query);
        return sendSuccess(res, result, 'Shop verifications fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/verifications/users',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const query = adminVerificationsQuerySchema.parse(req.query);
        const result = await service.listUserVerifications(query);
        return sendSuccess(res, result, 'User verifications fetched');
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
        const shopService = new ShopService(prisma, firebaseMessaging);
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
        const shopService = new ShopService(prisma, firebaseMessaging);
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
        const shopService = new ShopService(prisma, firebaseMessaging);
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
        const shopService = new ShopService(prisma, firebaseMessaging);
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

  // -------------------------------------------------------------------------
  // Reports, Chat Evidence & Reviews Moderation
  // -------------------------------------------------------------------------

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
    '/reports/shops',
    requireAuth,
    requireRole(RoleName.MODERATOR, RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const query = adminReportsQuerySchema.parse(req.query);
        const result = await service.listShopReports(query);
        return sendSuccess(res, result, 'Shop reports fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/reports/shops/:id',
    requireAuth,
    requireRole(RoleName.MODERATOR, RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const payload = resolveReportSchema.parse(req.body ?? {});
        const updated = await service.resolveShopReport(
          String(req.params.id),
          req.authUser.id,
          payload,
        );
        return sendSuccess(res, updated, 'Shop report updated');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/conversations/:id',
    requireAuth,
    requireRole(RoleName.MODERATOR, RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const data = await service.getConversationForModeration(
          String(req.params.id),
        );
        return sendSuccess(res, data, 'Conversation fetched for moderation');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/reviews',
    requireAuth,
    requireRole(RoleName.MODERATOR, RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const query = adminReviewsQuerySchema.parse(req.query);
        const result = await service.listReviews(query);
        return sendSuccess(res, result, 'Admin reviews fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.delete(
    '/reviews/:id',
    requireAuth,
    requireRole(RoleName.MODERATOR, RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const result = await service.deleteReview(
          String(req.params.id),
          req.authUser.id,
        );
        return sendSuccess(res, result, 'Review deleted by admin');
      } catch (err) {
        return next(err);
      }
    },
  );

  // -------------------------------------------------------------------------
  // Payments, Promotions, Referrals & Broadcast Notifications
  // -------------------------------------------------------------------------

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

  router.get(
    '/promotions',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const query = adminPromotionsQuerySchema.parse(req.query);
        const result = await service.listPromotions(query);
        return sendSuccess(res, result, 'Admin promotions fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/promotions/:id',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const payload = adminUpdatePromotionSchema.parse(req.body ?? {});
        const updated = await service.updatePromotion(
          String(req.params.id),
          req.authUser.id,
          payload,
        );
        return sendSuccess(res, updated, 'Promotion updated');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/referrals',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const query = adminReferralsQuerySchema.parse(req.query);
        const result = await service.listReferrals(query);
        return sendSuccess(res, result, 'Admin referrals fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/referrals/:id',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const payload = adminUpdateReferralSchema.parse(req.body ?? {});
        const updated = await service.updateReferral(
          String(req.params.id),
          req.authUser.id,
          payload,
        );
        return sendSuccess(res, updated, 'Referral updated');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.post(
    '/notifications/broadcast',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const payload = broadcastNotificationSchema.parse(req.body ?? {});
        const result = await service.broadcastNotification(
          req.authUser.id,
          payload,
        );
        return sendSuccess(res, result, 'Broadcast notification dispatched', 201);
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
        const summary = await runShopSubscriptionChecks(
          prisma,
          new Date(),
          firebaseMessaging,
        );
        return sendSuccess(res, summary, 'Subscription expiry checks completed');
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
        const query = adminLogsQuerySchema.parse(req.query);
        const result = await service.listAdminLogs(query);
        return sendSuccess(res, result, 'Admin logs fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  return router;
}
