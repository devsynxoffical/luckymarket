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
import { PaymentService } from './payment.service';
import {
  createAdPaymentReceiptSchema,
  createPaymentSchema,
  listMyPaymentsQuerySchema,
} from './payment.validation';

export function createPaymentRouter(
  prisma: PrismaClient,
  firebaseAuth: FirebaseAuthProvider,
  firebaseMessaging?: FirebaseMessagingProvider,
): Router {
  const router = Router();
  const { requireAuth } = createAuthMiddleware({ prisma, firebaseAuth });
  const service = new PaymentService(prisma, firebaseMessaging);

  router.post(
    '/',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const payload = createPaymentSchema.parse(req.body ?? {});
        const created = await service.submitPayment(req.authUser.id, payload);
        return sendSuccess(
          res,
          created,
          'Payment submitted and pending verification',
          201,
        );
      } catch (err) {
        return next(err);
      }
    },
  );

  router.post(
    '/ad-receipt',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const payload = createAdPaymentReceiptSchema.parse(req.body ?? {});
        const created = await service.submitAdPaymentReceipt(
          req.authUser.id,
          payload,
        );
        return sendSuccess(
          res,
          created,
          'Ad payment receipt submitted and pending verification',
          201,
        );
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/my',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const query = listMyPaymentsQuerySchema.parse(req.query);
        const result = await service.listMyPayments(req.authUser.id, query);
        return sendSuccess(res, result, 'Payments fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/:id',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const payment = await service.getMyPaymentById(
          req.authUser.id,
          String(req.params.id),
        );
        return sendSuccess(res, payment, 'Payment fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.post(
    '/webhook',
    (_req, _res, next: NextFunction) => {
      // Online payment gateway webhooks (JazzCash / EasyPaisa / Stripe) require
      // provider-specific merchant/signing secrets configured in environment variables.
      return next(
        new AppError(
          503,
          'Automated payment gateway webhook is not configured; manual verification is active',
        ),
      );
    },
  );

  return router;
}
