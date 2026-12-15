import { PrismaClient } from '@prisma/client';
import { NextFunction, Response, Router } from 'express';
import { FirebaseAuthProvider } from '../../config/firebase';
import {
  AuthenticatedRequest,
  createAuthMiddleware,
} from '../../middleware/auth.middleware';
import { AppError } from '../../middleware/error_handler';
import { sendSuccess } from '../../utils/api_response';
import { ListingService } from './listing.service';
import {
  createListingSchema,
  myListingsQuerySchema,
  searchListingsQuerySchema,
  updateListingSchema,
} from './listing.validation';

export function createListingRouter(
  prisma: PrismaClient,
  firebaseAuth: FirebaseAuthProvider,
): Router {
  const router = Router();
  const { requireAuth } = createAuthMiddleware({ prisma, firebaseAuth });
  const listingService = new ListingService(prisma);

  const optionalAuth = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): void => {
    if (!req.headers.authorization) {
      return next();
    }
    void requireAuth(req, res, (err?: unknown) => {
      if (err) {
        req.authUser = undefined;
      }
      next();
    });
  };

  router.get(
    '/',
    optionalAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const query = searchListingsQuerySchema.parse(req.query);
        const result = await listingService.searchPublicListings(
          query,
          req.authUser?.id,
        );
        return sendSuccess(res, result, 'Listings fetched');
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
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const query = myListingsQuerySchema.parse(req.query);
        const result = await listingService.getMyListings(
          req.authUser.id,
          query,
        );
        return sendSuccess(res, result, 'User listings fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/me/quota',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const quota = await listingService.getUserAdQuota(req.authUser.id);
        return sendSuccess(res, quota, 'User ad quota fetched');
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
        const listing = await listingService.getListingById(
          String(req.params.id),
          req.authUser?.id,
          req.authUser?.roles ?? [],
        );
        return sendSuccess(res, listing, 'Listing details fetched');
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
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const payload = createListingSchema.parse(req.body ?? {});
        const created = await listingService.createListing(
          req.authUser.id,
          payload,
        );
        return sendSuccess(res, created, 'Listing created', 201);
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
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const payload = updateListingSchema.parse(req.body ?? {});
        const updated = await listingService.updateListing(
          String(req.params.id),
          req.authUser.id,
          payload,
        );
        return sendSuccess(res, updated, 'Listing updated');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/:id/pause',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const updated = await listingService.pauseListing(
          String(req.params.id),
          req.authUser.id,
        );
        return sendSuccess(res, updated, 'Listing paused');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/:id/resume',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const updated = await listingService.resumeListing(
          String(req.params.id),
          req.authUser.id,
        );
        return sendSuccess(res, updated, 'Listing resumed');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/:id/sold',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const updated = await listingService.markAsSold(
          String(req.params.id),
          req.authUser.id,
        );
        return sendSuccess(res, updated, 'Listing marked as sold');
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
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        await listingService.deleteListing(
          String(req.params.id),
          req.authUser.id,
        );
        return sendSuccess(res, { deleted: true }, 'Listing deleted');
      } catch (err) {
        return next(err);
      }
    },
  );

  return router;
}
