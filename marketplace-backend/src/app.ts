import { PrismaClient } from '@prisma/client';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import {
  CloudinaryProvider,
  defaultCloudinaryProvider,
} from './config/cloudinary';
import { prisma as defaultPrisma } from './config/database';
import { env } from './config/env';
import {
  defaultFirebaseAuthProvider,
  defaultFirebaseMessagingProvider,
  FirebaseAuthProvider,
  FirebaseMessagingProvider,
} from './config/firebase';
import { errorHandler, notFoundHandler } from './middleware/error_handler';
import { createAdminRouter } from './modules/admin/admin.routes';
import { createAuthRouter } from './modules/auth/auth.routes';
import { createBannerRouter } from './modules/banners/banner.routes';
import { createCategoryRouter } from './modules/categories/category.routes';
import { createConversationRouter } from './modules/conversations/conversation.routes';
import { createFavoriteRouter } from './modules/favorites/favorite.routes';
import { createListingImageRouter } from './modules/listing-images/listing_image.routes';
import { createListingRouter } from './modules/listings/listing.routes';
import { createLocationRouter } from './modules/locations/location.routes';
import { createNotificationRouter } from './modules/notifications/notification.routes';
import { createPackageRouter } from './modules/packages/package.routes';
import { createPaymentRouter } from './modules/payments/payment.routes';
import { createPromotionRouter } from './modules/promotions/promotion.routes';
import { createReferralRouter } from './modules/referrals/referral.routes';
import { createReportRouter } from './modules/reports/report.routes';
import { createReviewRouter } from './modules/reviews/review.routes';
import { createSettingRouter } from './modules/settings/setting.routes';
import { createShareRouter } from './modules/share/share.routes';
import { createShopRouter } from './modules/shops/shop.routes';
import { createUserRouter } from './modules/users/user.routes';
import { sendSuccess } from './utils/api_response';

export interface AppDependencies {
  prisma?: PrismaClient;
  firebaseAuth?: FirebaseAuthProvider;
  firebaseMessaging?: FirebaseMessagingProvider;
  cloudinary?: CloudinaryProvider;
}

export function createApp(deps: AppDependencies = {}) {
  const app = express();
  const prisma = deps.prisma ?? defaultPrisma;
  const firebaseAuth = deps.firebaseAuth ?? defaultFirebaseAuthProvider;
  const firebaseMessaging =
    deps.firebaseMessaging ?? defaultFirebaseMessagingProvider;
  const cloudinary = deps.cloudinary ?? defaultCloudinaryProvider;

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN.split(','),
      credentials: true,
    }),
  );
  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 300,
      standardHeaders: true,
      legacyHeaders: false,
    }),
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/', (_req, res) => {
    return sendSuccess(
      res,
      {
        service: 'lakki-market-backend',
        environment: env.NODE_ENV,
        health: '/api/v1/health',
      },
      'Lakki Market API is running',
    );
  });

  app.get('/api/v1/health', (_req, res) => {
    return sendSuccess(
      res,
      {
        service: 'lakki-market-backend',
        environment: env.NODE_ENV,
        firebaseProjectId: env.FIREBASE_PROJECT_ID,
        firebaseConfigured: firebaseAuth.isConfigured(),
        databaseConfigured: env.DATABASE_URL.length > 0,
        timestamp: new Date().toISOString(),
      },
      'Service is healthy',
    );
  });

  app.use('/api/v1/auth', createAuthRouter(prisma, firebaseAuth));
  app.use('/', createShareRouter(prisma));
  app.use('/api/v1/banners', createBannerRouter(prisma, firebaseAuth, cloudinary));
  app.use('/api/v1/users', createUserRouter(prisma, firebaseAuth, cloudinary));
  app.use('/api/v1/categories', createCategoryRouter(prisma, firebaseAuth));
  app.use('/api/v1/locations', createLocationRouter(prisma, firebaseAuth));
  app.use('/api/v1/listings', createListingRouter(prisma, firebaseAuth));
  app.use(
    '/api/v1/listings',
    createListingImageRouter(prisma, firebaseAuth, cloudinary),
  );
  app.use('/api/v1/favorites', createFavoriteRouter(prisma, firebaseAuth));
  app.use(
    '/api/v1/conversations',
    createConversationRouter(prisma, firebaseAuth, firebaseMessaging),
  );
  app.use(
    '/api/v1/notifications',
    createNotificationRouter(prisma, firebaseAuth, firebaseMessaging),
  );
  app.use('/api/v1/reports', createReportRouter(prisma, firebaseAuth));
  app.use('/api/v1/packages', createPackageRouter(prisma, firebaseAuth));
  app.use(
    '/api/v1/payments',
    createPaymentRouter(prisma, firebaseAuth, firebaseMessaging),
  );
  app.use('/api/v1/reviews', createReviewRouter(prisma, firebaseAuth));
  app.use('/api/v1/settings', createSettingRouter(prisma, firebaseAuth));
  app.use(
    '/api/v1/shops',
    createShopRouter(prisma, firebaseAuth, firebaseMessaging),
  );
  app.use('/api/v1/referrals', createReferralRouter(prisma, firebaseAuth));
  app.use('/api/v1/promotions', createPromotionRouter(prisma, firebaseAuth));
  app.use(
    '/api/v1/admin',
    createAdminRouter(prisma, firebaseAuth, firebaseMessaging, cloudinary),
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
