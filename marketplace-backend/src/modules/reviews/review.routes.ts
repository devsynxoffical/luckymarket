import { PrismaClient } from '@prisma/client';
import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { FirebaseAuthProvider } from '../../config/firebase';
import {
  AuthenticatedRequest,
  createAuthMiddleware,
} from '../../middleware/auth.middleware';
import { AppError } from '../../middleware/error_handler';
import { sendSuccess } from '../../utils/api_response';
import { ReviewService } from './review.service';
import {
  createReviewSchema,
  listReviewsQuerySchema,
  updateReviewSchema,
} from './review.validation';

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const replyReviewSchema = z
  .object({
    reply: z.string().trim().min(2).max(1000),
  })
  .strict();

export function createReviewRouter(
  prisma: PrismaClient,
  firebaseAuth: FirebaseAuthProvider,
): Router {
  const router = Router();
  const { requireAuth } = createAuthMiddleware({ prisma, firebaseAuth });
  const service = new ReviewService(prisma);

  router.get(
    '/users/:userId',
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const query = listReviewsQuerySchema.parse(req.query);
        const result = await service.listUserReviews(
          String(req.params.userId),
          query,
        );
        return sendSuccess(res, result, 'User reviews fetched');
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
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const payload = createReviewSchema.parse(req.body ?? {});
        const created = await service.createReview(req.authUser.id, payload);
        return sendSuccess(res, created, 'Review submitted', 201);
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
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const payload = updateReviewSchema.parse(req.body ?? {});
        const updated = await service.updateMyReview(
          String(req.params.id),
          req.authUser.id,
          payload,
        );
        return sendSuccess(res, updated, 'Review updated');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.post(
    '/:id/reply',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const reviewId = String(req.params.id);
        if (!uuidRegex.test(reviewId)) {
          throw new AppError(400, 'Invalid review ID');
        }
        const { reply } = replyReviewSchema.parse(req.body ?? {});
        const review = await prisma.review.findUnique({
          where: { id: reviewId },
        });
        if (!review) throw new AppError(404, 'Review not found');
        if (review.revieweeId !== req.authUser.id) {
          throw new AppError(403, 'Only the shop/seller owner can reply');
        }
        const updated = await prisma.review.update({
          where: { id: review.id },
          data: { ownerReply: reply, ownerRepliedAt: new Date() },
        });
        return sendSuccess(res, updated, 'Reply added');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.delete(
    '/:id',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) throw new AppError(401, 'Authentication required');
        const result = await service.deleteMyReview(
          String(req.params.id),
          req.authUser.id,
        );
        return sendSuccess(res, result, 'Review deleted');
      } catch (err) {
        return next(err);
      }
    },
  );

  return router;
}
