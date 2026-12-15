import crypto from 'crypto';
import { PrismaClient } from '@prisma/client';
import { AppError } from '../middleware/error_handler';

export const SHOP_SUBSCRIPTION_FEE_PKR = 300;
export const SHOP_SUBSCRIPTION_DURATION_DAYS = 30;
export const FREE_ADS_QUOTA = 5;
export const PAID_AD_FEE_PKR = 50;

export function computeReceiptHash(
  proofUrl?: string | null,
  explicitHash?: string | null,
): string | null {
  if (explicitHash && explicitHash.trim().length > 0) {
    return explicitHash.trim().toLowerCase();
  }
  if (!proofUrl || proofUrl.trim().length === 0) {
    return null;
  }
  return crypto
    .createHash('sha256')
    .update(proofUrl.trim().toLowerCase())
    .digest('hex');
}

export async function assertNoDuplicateReceipt(
  prisma: PrismaClient,
  referenceCode?: string | null,
  receiptHash?: string | null,
): Promise<void> {
  const normalizedRef = referenceCode?.trim();
  if (normalizedRef) {
    const existingByRef = await prisma.payment.findFirst({
      where: {
        referenceCode: { equals: normalizedRef, mode: 'insensitive' },
      },
      select: { id: true, status: true },
    });
    if (existingByRef) {
      throw new AppError(
        409,
        'Duplicate payment reference code. Each payment transaction must use a unique reference.',
      );
    }
  }

  if (receiptHash) {
    const existingByHash = await prisma.payment.findFirst({
      where: { receiptHash },
      select: { id: true, status: true },
    });
    if (existingByHash) {
      throw new AppError(
        409,
        'Duplicate payment receipt detected. Please upload a unique payment receipt.',
      );
    }
  }
}

export function isShopSubscriptionActive(
  shop: {
    approvalStatus: string;
    subscriptionStatus: string;
    isTemporarilyDeactivated: boolean;
    subscriptionExpiresAt: Date | null;
  },
  now: Date = new Date(),
): boolean {
  if (shop.approvalStatus !== 'APPROVED') return false;
  if (shop.subscriptionStatus !== 'ACTIVE') return false;
  if (shop.isTemporarilyDeactivated) return false;
  if (!shop.subscriptionExpiresAt) return false;
  return shop.subscriptionExpiresAt.getTime() > now.getTime();
}
