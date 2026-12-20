import crypto from 'crypto';
import { PrismaClient } from '@prisma/client';
import { AppError } from '../middleware/error_handler';

export const SHOP_SUBSCRIPTION_FEE_PKR = 300;
export const SHOP_SUBSCRIPTION_DURATION_DAYS = 30;
export const FREE_ADS_QUOTA = 5;
export const PAID_AD_FEE_PKR = 50;
export const FREE_SHOP_PRODUCTS_LIMIT = 5;
export const SHOP_DAILY_POST_LIMIT = 10;
export const REFERRAL_BONUS_ADS = 1;

export interface MonetizationConfig {
  freeAdsQuota: number;
  paidAdFeePkr: number;
  shopSubscriptionFeePkr: number;
  shopSubscriptionDurationDays: number;
  freeShopProductsLimit: number;
  shopDailyPostLimit: number;
  referralBonusAds: number;
  referralEnabled: boolean;
  requireShopPaymentOnApply: boolean;
}

function readPositiveNumber(val: unknown, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0
    ? val
    : fallback;
}

export async function getMonetizationConfig(
  prisma: PrismaClient,
): Promise<MonetizationConfig> {
  const defaults: MonetizationConfig = {
    freeAdsQuota: FREE_ADS_QUOTA,
    paidAdFeePkr: PAID_AD_FEE_PKR,
    shopSubscriptionFeePkr: SHOP_SUBSCRIPTION_FEE_PKR,
    shopSubscriptionDurationDays: SHOP_SUBSCRIPTION_DURATION_DAYS,
    freeShopProductsLimit: FREE_SHOP_PRODUCTS_LIMIT,
    shopDailyPostLimit: SHOP_DAILY_POST_LIMIT,
    referralBonusAds: REFERRAL_BONUS_ADS,
    referralEnabled: true,
    requireShopPaymentOnApply: false,
  };

  if (!prisma.appSetting || typeof prisma.appSetting.findUnique !== 'function') {
    return defaults;
  }

  const [monetizationRow, moderationRow] = await Promise.all([
    prisma.appSetting
      .findUnique({ where: { key: 'monetization_config' }, select: { value: true } })
      .catch(() => null),
    prisma.appSetting
      .findUnique({ where: { key: 'listing_moderation' }, select: { value: true } })
      .catch(() => null),
  ]);

  const mon =
    monetizationRow &&
    typeof monetizationRow.value === 'object' &&
    monetizationRow.value !== null
      ? (monetizationRow.value as Record<string, unknown>)
      : {};
  const mod =
    moderationRow &&
    typeof moderationRow.value === 'object' &&
    moderationRow.value !== null
      ? (moderationRow.value as Record<string, unknown>)
      : {};

  return {
    freeAdsQuota: readPositiveNumber(
      mon.freeAdsQuota ?? mod.freePostLimit,
      defaults.freeAdsQuota,
    ),
    paidAdFeePkr: readPositiveNumber(
      mon.paidAdFeePkr ?? mod.postFeePkr,
      defaults.paidAdFeePkr,
    ),
    shopSubscriptionFeePkr: readPositiveNumber(
      mon.shopSubscriptionFeePkr,
      defaults.shopSubscriptionFeePkr,
    ),
    shopSubscriptionDurationDays: Math.max(
      1,
      readPositiveNumber(
        mon.shopSubscriptionDurationDays,
        defaults.shopSubscriptionDurationDays,
      ),
    ),
    freeShopProductsLimit: readPositiveNumber(
      mon.freeShopProductsLimit,
      defaults.freeShopProductsLimit,
    ),
    shopDailyPostLimit: Math.max(
      1,
      readPositiveNumber(mon.shopDailyPostLimit, defaults.shopDailyPostLimit),
    ),
    referralBonusAds: readPositiveNumber(
      mon.referralBonusAds,
      defaults.referralBonusAds,
    ),
    referralEnabled:
      typeof mon.referralEnabled === 'boolean'
        ? mon.referralEnabled
        : defaults.referralEnabled,
    requireShopPaymentOnApply:
      typeof mon.requireShopPaymentOnApply === 'boolean'
        ? mon.requireShopPaymentOnApply
        : defaults.requireShopPaymentOnApply,
  };
}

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
  if (!prisma.payment || typeof prisma.payment.findFirst !== 'function') {
    return;
  }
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
  if (!shop.subscriptionExpiresAt) return true;
  return shop.subscriptionExpiresAt.getTime() > now.getTime();
}

export function hasPaidActiveShopSubscription(
  shop: {
    approvalStatus: string;
    subscriptionStatus: string;
    isTemporarilyDeactivated: boolean;
    subscriptionExpiresAt: Date | null;
  },
  now: Date = new Date(),
): boolean {
  if (!shop.subscriptionExpiresAt) return false;
  return isShopSubscriptionActive(shop, now);
}
