import crypto from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { NextFunction, Response, Router } from 'express';
import { z } from 'zod';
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

  const otpRequestSchema = z
    .object({
      email: z.string().trim().email().optional(),
    })
    .strict();

  const otpVerifySchema = z
    .object({
      email: z.string().trim().email().optional(),
      code: z.string().trim().regex(/^\d{6}$/, 'OTP must be 6 digits'),
    })
    .strict();

  router.post(
    '/otp/request',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const user = req.authUser!;
        const body = otpRequestSchema.parse(req.body ?? {});
        const targetEmail = (body.email ?? user.email ?? '').trim().toLowerCase();
        if (!targetEmail) {
          throw new AppError(400, 'Email address is required for OTP verification');
        }

        const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
        const recentCount = await prisma.emailOtp.count({
          where: { userId: user.id, createdAt: { gte: oneHourAgo } },
        });
        if (recentCount >= 5) {
          throw new AppError(429, 'OTP resend limit reached. Try again later.');
        }

        const latest = await prisma.emailOtp.findFirst({
          where: { userId: user.id, email: targetEmail },
          orderBy: { createdAt: 'desc' },
        });
        if (latest && Date.now() - latest.lastSentAt.getTime() < 60 * 1000) {
          throw new AppError(429, 'Please wait 60 seconds before requesting another OTP.');
        }

        const rawOtp = crypto.randomInt(100000, 999999).toString();
        const codeHash = crypto.createHash('sha256').update(rawOtp).digest('hex');
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

        await prisma.emailOtp.create({
          data: {
            userId: user.id,
            email: targetEmail,
            codeHash,
            expiresAt,
            resendCount: (latest?.resendCount ?? 0) + 1,
          },
        });

        return sendSuccess(
          res,
          {
            sent: true,
            email: targetEmail,
            expiresAt,
            resendInSeconds: 60,
          },
          'Verification OTP generated and queued for delivery',
          201,
        );
      } catch (err) {
        return next(err);
      }
    },
  );

  router.post(
    '/otp/verify',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const user = req.authUser!;
        const body = otpVerifySchema.parse(req.body ?? {});
        const targetEmail = (body.email ?? user.email ?? '').trim().toLowerCase();
        if (!targetEmail) {
          throw new AppError(400, 'Email address is required');
        }

        const record = await prisma.emailOtp.findFirst({
          where: { userId: user.id, email: targetEmail, verifiedAt: null },
          orderBy: { createdAt: 'desc' },
        });
        if (!record) {
          throw new AppError(400, 'No pending OTP found. Request a new code.');
        }
        if (record.expiresAt.getTime() < Date.now()) {
          throw new AppError(400, 'OTP has expired. Request a new code.');
        }
        if (record.attempts >= 5) {
          throw new AppError(429, 'Maximum OTP attempts exceeded. Request a new code.');
        }

        const incomingHash = crypto
          .createHash('sha256')
          .update(body.code)
          .digest('hex');
        if (incomingHash !== record.codeHash) {
          await prisma.emailOtp.update({
            where: { id: record.id },
            data: { attempts: { increment: 1 } },
          });
          throw new AppError(400, 'Invalid OTP code.');
        }

        await prisma.$transaction([
          prisma.emailOtp.update({
            where: { id: record.id },
            data: { verifiedAt: new Date() },
          }),
          prisma.user.update({
            where: { id: user.id },
            data: { emailVerified: true },
          }),
        ]);

        return sendSuccess(
          res,
          { verified: true, email: targetEmail },
          'Email verified via OTP',
        );
      } catch (err) {
        return next(err);
      }
    },
  );

  return router;
}
