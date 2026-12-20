import { Prisma, PrismaClient, RoleName } from '@prisma/client';
import { NextFunction, Request, Response, Router } from 'express';
import { FirebaseAuthProvider } from '../../config/firebase';
import {
  AuthenticatedRequest,
  createAuthMiddleware,
  requireRole,
} from '../../middleware/auth.middleware';
import { sendSuccess } from '../../utils/api_response';
import { CategoryService } from './category.service';
import {
  createCategorySchema,
  updateCategorySchema,
} from './category.validation';

export function createCategoryRouter(
  prisma: PrismaClient,
  firebaseAuth: FirebaseAuthProvider,
): Router {
  const router = Router();
  const { requireAuth } = createAuthMiddleware({ prisma, firebaseAuth });
  const categoryService = new CategoryService(prisma);

  const logAdmin = async (
    adminId: string | undefined,
    action: string,
    targetId: string,
    metadata?: Record<string, unknown>,
  ) => {
    if (!adminId || typeof prisma.adminLog?.create !== 'function') return;
    await prisma.adminLog.create({
      data: {
        adminId,
        action,
        targetType: 'CATEGORY',
        targetId,
        metadata: metadata as Prisma.InputJsonValue | undefined,
      },
    });
  };

  router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const categories = await categoryService.listCategories(false);
      return sendSuccess(res, categories, 'Categories fetched');
    } catch (err) {
      return next(err);
    }
  });

  router.get(
    '/admin',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const categories = await categoryService.listCategories(true);
        return sendSuccess(res, categories, 'All categories fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/admin',
    requireAuth,
    requireRole(RoleName.ADMIN, RoleName.SUPER_ADMIN),
    async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const categories = await categoryService.listCategories(true);
        return sendSuccess(res, categories, 'All categories fetched');
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/:idOrSlug/subcategories',
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const result = await categoryService.listSubcategories(
          String(req.params.idOrSlug),
        );
        return sendSuccess(res, result, 'Subcategories fetched');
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
        const payload = createCategorySchema.parse(req.body ?? {});
        const created = await categoryService.createCategory(payload);
        await logAdmin(req.authUser?.id, 'CATEGORY_CREATED', created.id, {
          name: created.name,
          slug: created.slug,
        });
        return sendSuccess(res, created, 'Category created', 201);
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
        const payload = updateCategorySchema.parse(req.body ?? {});
        const updated = await categoryService.updateCategory(
          String(req.params.id),
          payload,
        );
        await logAdmin(req.authUser?.id, 'CATEGORY_UPDATED', updated.id, payload);
        return sendSuccess(res, updated, 'Category updated');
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
        const deactivated = await categoryService.deactivateCategory(
          String(req.params.id),
        );
        await logAdmin(req.authUser?.id, 'CATEGORY_DEACTIVATED', deactivated.id);
        return sendSuccess(res, deactivated, 'Category deactivated');
      } catch (err) {
        return next(err);
      }
    },
  );

  return router;
}
