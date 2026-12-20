import { PrismaClient, RoleName } from '@prisma/client';
import { NextFunction, Request, Response, Router } from 'express';
import { FirebaseAuthProvider } from '../../config/firebase';
import {
  AuthenticatedRequest,
  createAuthMiddleware,
  requireRole,
} from '../../middleware/auth.middleware';
import { sendSuccess } from '../../utils/api_response';
import { LocationService } from './location.service';
import {
  createLocationSchema,
  listLocationsQuerySchema,
  updateLocationSchema,
} from './location.validation';

export function createLocationRouter(
  prisma: PrismaClient,
  firebaseAuth?: FirebaseAuthProvider,
): Router {
  const router = Router();
  const locationService = new LocationService(prisma);

  router.get('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = listLocationsQuerySchema.parse(req.query);
      const locations = await locationService.listLocations(query, false);
      return sendSuccess(res, locations, 'Locations fetched');
    } catch (err) {
      return next(err);
    }
  });

  router.get(
    '/provinces',
    async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const tree = await locationService.listProvincesTree();
        return sendSuccess(res, tree, 'Provinces and districts fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  if (firebaseAuth) {
    const { requireAuth } = createAuthMiddleware({ prisma, firebaseAuth });

    router.get(
      '/admin',
      requireAuth,
      requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
      async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
          const query = listLocationsQuerySchema.parse(req.query);
          const locations = await locationService.listLocations(query, true);
          return sendSuccess(res, locations, 'All locations fetched');
        } catch (err) {
          return next(err);
        }
      },
    );

    router.post(
      '/',
      requireAuth,
      requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
      async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
          const payload = createLocationSchema.parse(req.body ?? {});
          const created = await locationService.createLocation(
            payload,
            req.authUser?.id,
          );
          return sendSuccess(res, created, 'Location created', 201);
        } catch (err) {
          return next(err);
        }
      },
    );

    router.patch(
      '/:id',
      requireAuth,
      requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
      async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
          const payload = updateLocationSchema.parse(req.body ?? {});
          const updated = await locationService.updateLocation(
            String(req.params.id),
            payload,
            req.authUser?.id,
          );
          return sendSuccess(res, updated, 'Location updated');
        } catch (err) {
          return next(err);
        }
      },
    );

    router.delete(
      '/:id',
      requireAuth,
      requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
      async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
          const deactivated = await locationService.deactivateLocation(
            String(req.params.id),
            req.authUser?.id,
          );
          return sendSuccess(res, deactivated, 'Location deactivated');
        } catch (err) {
          return next(err);
        }
      },
    );
  }

  return router;
}
