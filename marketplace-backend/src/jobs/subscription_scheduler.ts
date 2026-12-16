import {
  NotificationType,
  PrismaClient,
  ShopApprovalStatus,
  ShopSubscriptionStatus,
} from '@prisma/client';
import { NotificationService } from '../modules/notifications/notification.service';

export interface SubscriptionCheckSummary {
  reminders7DaySent: number;
  reminders1DaySent: number;
  expiredCount: number;
}

export async function runShopSubscriptionChecks(
  prisma: PrismaClient,
  now: Date = new Date(),
): Promise<SubscriptionCheckSummary> {
  const notifications = new NotificationService(prisma);
  const oneDayMs = 24 * 60 * 60 * 1000;
  const sevenDaysMs = 7 * oneDayMs;

  const activeShops = await prisma.shop.findMany({
    where: {
      approvalStatus: ShopApprovalStatus.APPROVED,
      subscriptionStatus: ShopSubscriptionStatus.ACTIVE,
      subscriptionExpiresAt: { not: null },
    },
  });

  let reminders7DaySent = 0;
  let reminders1DaySent = 0;
  let expiredCount = 0;

  for (const shop of activeShops) {
    const expiresAt = shop.subscriptionExpiresAt;
    if (!expiresAt) continue;

    const remainingMs = expiresAt.getTime() - now.getTime();

    if (remainingMs <= 0) {
      await prisma.$transaction(async (tx) => {
        await tx.shop.update({
          where: { id: shop.id },
          data: {
            subscriptionStatus: ShopSubscriptionStatus.EXPIRED,
            isTemporarilyDeactivated: true,
            deactivatedAt: now,
            expiredNoticeSentFor: expiresAt,
          },
        });
        await tx.shopSubscription.updateMany({
          where: {
            shopId: shop.id,
            status: ShopSubscriptionStatus.ACTIVE,
          },
          data: { status: ShopSubscriptionStatus.EXPIRED },
        });
      });

      if (shop.expiredNoticeSentFor?.getTime() !== expiresAt.getTime()) {
        await notifications.createAndDispatch({
          userId: shop.ownerId,
          type: NotificationType.SHOP_SUBSCRIPTION_EXPIRED,
          title: 'Shop Subscription Expired',
          body: `Your shop "${shop.name}" subscription has expired and is temporarily hidden. Renew for Rs. 300 to restore visibility (all your products are preserved).`,
          data: { shopId: shop.id },
        });
      }
      expiredCount += 1;
      continue;
    }

    if (
      remainingMs <= oneDayMs &&
      shop.reminder1DaySentFor?.getTime() !== expiresAt.getTime()
    ) {
      await prisma.shop.update({
        where: { id: shop.id },
        data: { reminder1DaySentFor: expiresAt },
      });
      await notifications.createAndDispatch({
        userId: shop.ownerId,
        type: NotificationType.SHOP_SUBSCRIPTION_REMINDER,
        title: 'Shop Subscription Expires Tomorrow',
        body: `Your shop "${shop.name}" subscription expires in less than 1 day. Renew for Rs. 300 to avoid interruption.`,
        data: { shopId: shop.id, daysRemaining: 1 },
      });
      reminders1DaySent += 1;
      continue;
    }

    if (
      remainingMs <= sevenDaysMs &&
      remainingMs > oneDayMs &&
      shop.reminder7DaySentFor?.getTime() !== expiresAt.getTime()
    ) {
      await prisma.shop.update({
        where: { id: shop.id },
        data: { reminder7DaySentFor: expiresAt },
      });
      await notifications.createAndDispatch({
        userId: shop.ownerId,
        type: NotificationType.SHOP_SUBSCRIPTION_REMINDER,
        title: 'Shop Subscription Expiring Soon',
        body: `Your shop "${shop.name}" subscription expires in ${Math.ceil(remainingMs / oneDayMs)} days. Renew for Rs. 300 to keep unlimited ads.`,
        data: { shopId: shop.id, daysRemaining: 7 },
      });
      reminders7DaySent += 1;
    }
  }

  // Expire finished listing promotions
  const expiredPromotions =
    (await prisma.listingPromotion?.findMany({
      where: {
        status: 'ACTIVE',
        expiresAt: { lte: now },
      },
    })) ?? [];
  for (const promo of expiredPromotions) {
    await prisma.$transaction(async (tx) => {
      await tx.listingPromotion.update({
        where: { id: promo.id },
        data: { status: 'EXPIRED' },
      });
      const stillActive = await tx.listingPromotion.count({
        where: {
          listingId: promo.listingId,
          status: 'ACTIVE',
          expiresAt: { gt: now },
        },
      });
      if (stillActive === 0) {
        await tx.listing.update({
          where: { id: promo.listingId },
          data: { isFeatured: false },
        });
      }
    });
  }

  return { reminders7DaySent, reminders1DaySent, expiredCount };
}

export function startSubscriptionScheduler(
  prisma: PrismaClient,
  intervalMs: number = 60 * 60 * 1000,
): () => void {
  const timer = setInterval(() => {
    void runShopSubscriptionChecks(prisma).catch((err) => {
      console.error('[subscription-scheduler] check failed:', err);
    });
  }, intervalMs);
  timer.unref?.();
  return () => clearInterval(timer);
}
