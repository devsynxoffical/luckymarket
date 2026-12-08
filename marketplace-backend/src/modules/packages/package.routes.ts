import { PrismaClient, RoleName } from '@prisma/client';
import { NextFunction, Request, Response, Router } from 'express';
import { FirebaseAuthProvider } from '../../config/firebase';
import {
  createAuthMiddleware,
  requireRole,
} from '../../middleware/auth.middleware';
import { sendSuccess } from '../../utils/api_response';
import { PackageService } from './package.service';
import {
  createPackageSchema,
  updatePackageSchema,
} from './package.validation';

export function createPackageRouter(
  prisma: PrismaClient,
  firebaseAuth: FirebaseAuthProvider,
): Router {
  const router = Router();
  const { requireAuth } = createAuthMiddleware({ prisma, firebaseAuth });
  const service = new PackageService(prisma);

  router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const items = await service.listPackages(false);
      return sendSuccess(res, items, 'Packages fetched');
    } catch (err) {
      return next(err);
    }
  });

  router.get(
    '/:id',
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const pkg = await service.getPackageById(String(req.params.id));
        return sendSuccess(res, pkg, 'Package fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.post(
    '/',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const payload = createPackageSchema.parse(req.body ?? {});
        const created = await service.createPackage(payload);
        return sendSuccess(res, created, 'Package created', 201);
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/:id',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const payload = updatePackageSchema.parse(req.body ?? {});
        const updated = await service.updatePackage(
          String(req.params.id),
          payload,
        );
        return sendSuccess(res, updated, 'Package updated');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.delete(
    '/:id',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const updated = await service.deactivatePackage(String(req.params.id));
        return sendSuccess(res, updated, 'Package deactivated');
      } catch (err) {
        return next(err);
      }
    },
  );

  return router;
}
