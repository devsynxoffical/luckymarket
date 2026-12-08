import { PrismaClient } from '@prisma/client';
import { NextFunction, Response, Router } from 'express';
import { FirebaseAuthProvider } from '../../config/firebase';
import {
  AuthenticatedRequest,
  createAuthMiddleware,
} from '../../middleware/auth.middleware';
import { AppError } from '../../middleware/error_handler';
import { sendSuccess } from '../../utils/api_response';
import { AuthService } from './auth.service';
import { logoutAuthSchema, syncAuthSchema } from './auth.validation';

export function createAuthRouter(
  prisma: PrismaClient,
  firebaseAuth: FirebaseAuthProvider,
): Router {
  const router = Router();
  const { verifyFirebaseToken, requireAuth } = createAuthMiddleware({
    prisma,
    firebaseAuth,
  });
  const authService = new AuthService(prisma, firebaseAuth);

  router.post(
    '/sync',
    verifyFirebaseToken,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.firebaseUser) {
          throw new AppError(401, 'Missing verified Firebase user');
        }
        const payload = syncAuthSchema.parse(req.body ?? {});
        const result = await authService.syncFirebaseUser(
          req.firebaseUser,
          payload,
        );
        return sendSuccess(
          res,
          result,
          result.isNewUser
            ? 'Account created and synchronized'
            : 'Account synchronized',
          result.isNewUser ? 201 : 200,
        );
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get(
    '/me',
    requireAuth,
    (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      if (!req.authUser || !req.firebaseUser) {
        return next(new AppError(401, 'Authentication required'));
      }
      return sendSuccess(
        res,
        {
          user: req.authUser,
          firebase: {
            uid: req.firebaseUser.uid,
            emailVerified: req.firebaseUser.emailVerified,
            signInProvider: req.firebaseUser.signInProvider,
          },
        },
        'Authenticated user fetched',
      );
    },
  );

  router.post(
    '/logout',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'Authentication required');
        }
        const payload = logoutAuthSchema.parse(req.body ?? {});
        await authService.logout(
          req.authUser.firebaseUid,
          req.authUser.id,
          payload,
        );
        return sendSuccess(res, { loggedOut: true }, 'Logged out successfully');
      } catch (err) {
        return next(err);
      }
    },
  );

  return router;
}
