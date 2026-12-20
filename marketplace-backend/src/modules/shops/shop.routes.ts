import { PrismaClient, RoleName } from '@prisma/client';
import { NextFunction, Response, Router } from 'express';
import {
  FirebaseAuthProvider,
  FirebaseMessagingProvider,
} from '../../config/firebase';
import {
  AuthenticatedRequest,
  createAuthMiddleware,
  requireRole,
} from '../../middleware/auth.middleware';
import { AppError } from '../../middleware/error_handler';
import { sendSuccess } from '../../utils/api_response';
import { ShopService } from './shop.service';
import {
  adminReviewShopSchema,
  applyShopSchema,
  createShopProductSchema,
  createShopSchema,
  renewShopSubscriptionSchema,
  searchShopsQuerySchema,
  submitShopVerificationSchema,
  updateShopProductSchema,
  updateShopSchema,
} from './shop.validation';

export function createShopRouter(
  prisma: PrismaClient,
  firebaseAuth: FirebaseAuthProvider,
  firebaseMessaging?: FirebaseMessagingProvider,
): Router {
  const router = Router();
  const { requireAuth } = createAuthMiddleware({ prisma, firebaseAuth });
  const shopService = new ShopService(prisma, firebaseMessaging);
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  const optionalAuth = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): void => {
    if (!req.headers.authorization) return next();
    void requireAuth(req, res, (err?: unknown) => {
      if (err) req.authUser = undefined;
      next();
    });
  };

  router.get('/', async (req, res, next) => {
    try {
      const query = searchShopsQuerySchema.parse(req.query);
      const data = await shopService.listPublicShops(query);
      return sendSuccess(res, data, 'Shops fetched successfully');
    } catch (err) {
      return next(err);
    }
  });

  router.get(
    '/me',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const shop = await shopService.getMyShop(req.authUser!.id);
        return sendSuccess(res, { shop }, 'Shop fetched successfully');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/me/subscription',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const data = await shopService.getMySubscription(req.authUser!.id);
        return sendSuccess(res, data, 'Shop subscription fetched successfully');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/me/subscription-history',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const data = await shopService.getMySubscriptionHistory(req.authUser!.id);
        return sendSuccess(
          res,
          data,
          'Shop subscription history fetched successfully',
        );
      } catch (err) {
        return next(err);
      }
    },
  );

  router.post(
    '/me/renew',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const input = renewShopSubscriptionSchema.parse(req.body);
        const data = await shopService.renewSubscription(req.authUser!.id, input);
        return sendSuccess(
          res,
          data,
          'Renewal receipt submitted and pending admin approval',
          201,
        );
      } catch (err) {
        return next(err);
      }
    },
  );

  router.post(
    '/:id/follow',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const shopId = String(req.params.id);
        if (!uuidRegex.test(shopId)) {
          throw new AppError(400, 'Invalid shop ID');
        }
        const shop = await prisma.shop.findUnique({
          where: { id: shopId },
          select: { id: true },
        });
        if (!shop) {
          throw new AppError(404, 'Shop not found');
        }
        const userId = req.authUser!.id;
        await prisma.shopFollow.upsert({
          where: { shopId_userId: { shopId, userId } },
          create: { shopId, userId },
          update: {},
        });
        const followersCount = await prisma.shopFollow.count({
          where: { shopId },
        });
        return sendSuccess(
          res,
          { following: true, followersCount },
          'Shop followed',
        );
      } catch (err) {
        return next(err);
      }
    },
  );

  router.delete(
    '/:id/follow',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const shopId = String(req.params.id);
        if (!uuidRegex.test(shopId)) {
          throw new AppError(400, 'Invalid shop ID');
        }
        const userId = req.authUser!.id;
        await prisma.shopFollow.deleteMany({
          where: { shopId, userId },
        });
        const followersCount = await prisma.shopFollow.count({
          where: { shopId },
        });
        return sendSuccess(
          res,
          { following: false, followersCount },
          'Shop unfollowed',
        );
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/me/verification',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const data = await shopService.getMyShopVerification(req.authUser!.id);
        return sendSuccess(res, data, 'Shop verification status fetched');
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
        const input = submitShopVerificationSchema.parse(req.body);
        const data = await shopService.submitShopVerification(
          req.authUser!.id,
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

  router.post(
    '/apply',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const input = applyShopSchema.parse(req.body);
        const shop = await shopService.applyForShop(req.authUser!.id, input);
        return sendSuccess(
          res,
          { shop },
          'Shop application submitted and pending approval',
          201,
        );
      } catch (err) {
        return next(err);
      }
    },
  );

  router.post(
    '/',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const input = createShopSchema.parse(req.body);
        const shop = await shopService.createShop(req.authUser!.id, input);
        return sendSuccess(res, { shop }, 'Shop created successfully', 201);
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/:id',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const input = updateShopSchema.parse(req.body);
        const shop = await shopService.updateShop(
          req.authUser!.id,
          String(req.params.id),
          input,
        );
        return sendSuccess(res, { shop }, 'Shop updated successfully');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/:id',
    optionalAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const data = await shopService.getShopProfile(
          String(req.params.id),
          req.authUser?.id,
        );
        return sendSuccess(res, data, 'Shop profile fetched successfully');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/:id/products',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const products = await shopService.listOwnerShopProducts(
          req.authUser!.id,
          String(req.params.id),
        );
        return sendSuccess(res, { products }, 'Shop products fetched successfully');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.post(
    '/:id/products',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const input = createShopProductSchema.parse(req.body);
        const product = await shopService.createShopProduct(
          req.authUser!.id,
          String(req.params.id),
          input,
        );
        return sendSuccess(
          res,
          { product },
          'Shop product created successfully',
          201,
        );
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/:id/products/:productId',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const input = updateShopProductSchema.parse(req.body);
        const product = await shopService.updateShopProduct(
          req.authUser!.id,
          String(req.params.id),
          String(req.params.productId),
          input,
        );
        return sendSuccess(
          res,
          { product },
          'Shop product updated successfully',
        );
      } catch (err) {
        return next(err);
      }
    },
  );

  router.delete(
    '/:id/products/:productId',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const result = await shopService.deleteShopProduct(
          req.authUser!.id,
          String(req.params.id),
          String(req.params.productId),
        );
        return sendSuccess(res, result, 'Shop product deleted successfully');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/:id/review',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const input = adminReviewShopSchema.parse(req.body);
        const shop = await shopService.reviewShop(
          String(req.params.id),
          input,
          req.authUser?.id,
        );
        return sendSuccess(res, { shop }, 'Shop review updated successfully');
      } catch (err) {
        return next(err);
      }
    },
  );

  return router;
}
