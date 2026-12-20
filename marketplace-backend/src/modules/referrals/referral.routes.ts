import crypto from 'node:crypto';
import { PrismaClient, ReferralStatus } from '@prisma/client';
import { NextFunction, Response, Router } from 'express';
import { z } from 'zod';
import { FirebaseAuthProvider } from '../../config/firebase';
import {
  AuthenticatedRequest,
  createAuthMiddleware,
} from '../../middleware/auth.middleware';
import { AppError } from '../../middleware/error_handler';
import { sendSuccess } from '../../utils/api_response';
import { getMonetizationConfig } from '../../utils/payment_receipt';

const applyReferralSchema = z
  .object({
    referralCode: z.string().trim().min(4).max(32),
  })
  .strict();

function generateReferralCode(userId: string): string {
  const hash = crypto
    .createHash('sha256')
    .update(userId)
    .digest('hex')
    .slice(0, 6)
    .toUpperCase();
  return `LKM-${hash}`;
}

export function createReferralRouter(
  prisma: PrismaClient,
  firebaseAuth: FirebaseAuthProvider,
): Router {
  const router = Router();
  const { requireAuth } = createAuthMiddleware({ prisma, firebaseAuth });

  router.get(
    '/me',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const userId = req.authUser!.id;
        let user = await prisma.user.findUnique({
          where: { id: userId },
          select: {
            id: true,
            referralCode: true,
            freeAdsBonus: true,
          },
        });
        if (!user) throw new AppError(404, 'User not found');

        if (!user.referralCode) {
          const code = generateReferralCode(user.id);
          user = await prisma.user.update({
            where: { id: user.id },
            data: { referralCode: code },
            select: {
              id: true,
              referralCode: true,
              freeAdsBonus: true,
            },
          });
        }

        const [referrals, supportSetting] = await Promise.all([
          prisma.referral.findMany({
            where: { inviterId: user.id },
            orderBy: { createdAt: 'desc' },
            include: {
              referredUser: {
                select: {
                  id: true,
                  name: true,
                  isVerified: true,
                  verificationStatus: true,
                  createdAt: true,
                },
              },
            },
          }),
          prisma.appSetting
            .findUnique({
              where: { key: 'owner_support' },
              select: { value: true },
            })
            .catch(() => null),
        ]);

        const supportRaw =
          supportSetting &&
          typeof supportSetting.value === 'object' &&
          supportSetting.value !== null
            ? (supportSetting.value as Record<string, unknown>)
            : {};
        const shareDomain =
          typeof supportRaw.referralBaseUrl === 'string' &&
          supportRaw.referralBaseUrl.trim().length > 0
            ? supportRaw.referralBaseUrl.trim().replace(/\/+$/, '')
            : 'https://lakkimarket.pk';

        const rewardedCount = referrals.filter(
          (r) => r.status === ReferralStatus.REWARDED,
        ).length;

        return sendSuccess(
          res,
          {
            referralCode: user.referralCode,
            shareLink: `${shareDomain}/join?ref=${user.referralCode}`,
            freeAdsBonus: user.freeAdsBonus,
            rewardedCount,
            referrals,
          },
          'Referral profile fetched',
        );
      } catch (err) {
        return next(err);
      }
    },
  );

  router.post(
    '/apply',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const userId = req.authUser!.id;
        const { referralCode } = applyReferralSchema.parse(req.body ?? {});
        const normalized = referralCode.toUpperCase();

        const config = await getMonetizationConfig(prisma);
        if (!config.referralEnabled) {
          throw new AppError(403, 'Referral program is currently disabled');
        }

        const existing = await prisma.referral.findUnique({
          where: { referredUserId: userId },
        });
        if (existing) {
          throw new AppError(
            409,
            'A referral code has already been applied to this account',
          );
        }

        const inviter = await prisma.user.findUnique({
          where: { referralCode: normalized },
          select: { id: true, name: true },
        });
        if (!inviter) {
          throw new AppError(404, 'Invalid referral code');
        }
        if (inviter.id === userId) {
          throw new AppError(400, 'You cannot refer yourself');
        }

        const currentUser = await prisma.user.findUnique({
          where: { id: userId },
          select: { isVerified: true },
        });

        const created = await prisma.$transaction(async (tx) => {
          const rewardNow = Boolean(currentUser?.isVerified);
          const ref = await tx.referral.create({
            data: {
              inviterId: inviter.id,
              referredUserId: userId,
              referralCode: normalized,
              status: rewardNow
                ? ReferralStatus.REWARDED
                : ReferralStatus.PENDING,
              rewardGrantedAt: rewardNow ? new Date() : null,
            },
          });
          if (rewardNow && config.referralBonusAds > 0) {
            await tx.user.update({
              where: { id: inviter.id },
              data: { freeAdsBonus: { increment: config.referralBonusAds } },
            });
          }
          return ref;
        });

        return sendSuccess(
          res,
          created,
          'Referral applied. Reward is granted once account verification completes.',
          201,
        );
      } catch (err) {
        return next(err);
      }
    },
  );

  return router;
}
