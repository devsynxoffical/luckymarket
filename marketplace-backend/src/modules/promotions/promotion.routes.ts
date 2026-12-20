import {
  ListingStatus,
  PaymentPurpose,
  PaymentStatus,
  PrismaClient,
  PromotionStatus,
} from '@prisma/client';
import { NextFunction, Response, Router } from 'express';
import { z } from 'zod';
import { FirebaseAuthProvider } from '../../config/firebase';
import {
  AuthenticatedRequest,
  createAuthMiddleware,
} from '../../middleware/auth.middleware';
import { AppError } from '../../middleware/error_handler';
import { sendSuccess } from '../../utils/api_response';
import {
  assertNoDuplicateReceipt,
  computeReceiptHash,
} from '../../utils/payment_receipt';

const applyPromotionSchema = z
  .object({
    listingId: z.string().uuid(),
    packageId: z.string().uuid(),
    referenceCode: z.string().trim().max(80).optional().default(''),
    proofUrl: z
      .string()
      .trim()
      .max(500)
      .refine(
        (v) => v === '' || /^https?:\/\//i.test(v) || v.startsWith('private/'),
        'proofUrl must be an http(s) URL or private storage key',
      )
      .optional()
      .default(''),
  })
  .strict()
  .refine(
    (data) =>
      (data.referenceCode && data.referenceCode.trim().length >= 3) ||
      (data.proofUrl && data.proofUrl.trim().length > 0),
    {
      message: 'Provide either a Transaction ID or a payment screenshot.',
    },
  );

export function createPromotionRouter(
  prisma: PrismaClient,
  firebaseAuth: FirebaseAuthProvider,
): Router {
  const router = Router();
  const { requireAuth } = createAuthMiddleware({ prisma, firebaseAuth });

  router.get(
    '/packages',
    async (_req, res: Response, next: NextFunction) => {
      try {
        const packages = await prisma.package.findMany({
          where: { isActive: true, isFeatured: true },
          orderBy: { price: 'asc' },
        });
        return sendSuccess(res, packages, 'Promotion packages fetched');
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
        const promotions = await prisma.listingPromotion.findMany({
          where: { userId: req.authUser!.id },
          orderBy: { createdAt: 'desc' },
          include: {
            listing: {
              select: { id: true, title: true, isFeatured: true, status: true },
            },
          },
        });
        return sendSuccess(res, promotions, 'User promotions fetched');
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
        const input = applyPromotionSchema.parse(req.body ?? {});

        const listing = await prisma.listing.findFirst({
          where: { id: input.listingId, deletedAt: null },
        });
        if (!listing) throw new AppError(404, 'Listing not found');
        if (listing.sellerId !== userId) {
          throw new AppError(403, 'You can only promote your own listing');
        }
        if (listing.status !== ListingStatus.APPROVED) {
          throw new AppError(
            409,
            'Only active approved listings can be promoted',
          );
        }

        const existingPending = await prisma.listingPromotion.findFirst({
          where: { listingId: listing.id, status: PromotionStatus.PENDING },
          select: { id: true },
        });
        if (existingPending) {
          throw new AppError(
            409,
            'A promotion request for this listing is already pending verification',
          );
        }

        const pkg = await prisma.package.findFirst({
          where: { id: input.packageId, isActive: true, isFeatured: true },
        });
        if (!pkg) throw new AppError(404, 'Promotion package not found');

        const receiptHash = computeReceiptHash(input.proofUrl, null);
        await assertNoDuplicateReceipt(prisma, input.referenceCode, receiptHash);

        const result = await prisma.$transaction(async (tx) => {
          const payment = await tx.payment.create({
            data: {
              userId,
              packageId: pkg.id,
              listingId: listing.id,
              purpose: PaymentPurpose.LISTING_PROMOTION,
              amount: pkg.price,
              currency: 'PKR',
              status: PaymentStatus.PENDING,
              referenceCode: input.referenceCode || null,
              proofUrl: input.proofUrl || null,
              receiptHash,
            },
          });
          const promotion = await tx.listingPromotion.create({
            data: {
              listingId: listing.id,
              userId,
              packageId: pkg.id,
              paymentId: payment.id,
              status: PromotionStatus.PENDING,
            },
          });
          return { payment, promotion };
        });

        return sendSuccess(
          res,
          result,
          'Promotion request submitted and pending admin approval',
          201,
        );
      } catch (err) {
        return next(err);
      }
    },
  );

  return router;
}
