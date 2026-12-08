import { PrismaClient } from '@prisma/client';
import { NextFunction, Response, Router } from 'express';
import { FirebaseAuthProvider } from '../../config/firebase';
import {
  AuthenticatedRequest,
  createAuthMiddleware,
} from '../../middleware/auth.middleware';
import { AppError } from '../../middleware/error_handler';
import { sendSuccess } from '../../utils/api_response';
import { FavoriteService } from './favorite.service';

export function createFavoriteRouter(
  prisma: PrismaClient,
  firebaseAuth: FirebaseAuthProvider,
): Router {
  const router = Router();
  const { requireAuth } = createAuthMiddleware({ prisma, firebaseAuth });
  const favoriteService = new FavoriteService(prisma);

  router.get(
    '/',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const items = await favoriteService.listMyFavorites(req.authUser.id);
        return sendSuccess(res, items, 'Favorites fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.post(
    '/:listingId',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const result = await favoriteService.addFavorite(
          req.authUser.id,
          String(req.params.listingId),
        );
        return sendSuccess(
          res,
          result,
          result.alreadyFavorited
            ? 'Listing already in favorites'
            : 'Added to favorites',
          result.alreadyFavorited ? 200 : 201,
        );
      } catch (err) {
        return next(err);
      }
    },
  );

  router.post(
    '/:listingId/toggle',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const result = await favoriteService.toggleFavorite(
          req.authUser.id,
          String(req.params.listingId),
        );
        return sendSuccess(res, result, 'Favorite toggled');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.delete(
    '/:listingId',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const result = await favoriteService.removeFavorite(
          req.authUser.id,
          String(req.params.listingId),
        );
        return sendSuccess(res, result, 'Removed from favorites');
      } catch (err) {
        return next(err);
      }
    },
  );

  return router;
}
