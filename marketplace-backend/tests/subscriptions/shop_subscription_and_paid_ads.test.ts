import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ListingCondition,
  ListingStatus,
  NotificationType,
  PaymentPurpose,
  PaymentStatus,
  PrismaClient,
  ShopApprovalStatus,
  ShopSubscriptionStatus,
  ShopVerificationStatus,
} from '@prisma/client';
import { runShopSubscriptionChecks } from '../../src/jobs/subscription_scheduler';
import { AdminService } from '../../src/modules/admin/admin.service';
import { ListingService } from '../../src/modules/listings/listing.service';
import { PaymentService } from '../../src/modules/payments/payment.service';
import { ShopService } from '../../src/modules/shops/shop.service';

const USER_1 = '11111111-1111-4111-8111-111111111111';
const ADMIN_1 = '22222222-2222-4222-8222-222222222222';
const CAT_1 = '33333333-3333-4333-8333-333333333333';

function createInMemoryPrismaMock() {
  const users = new Map<string, any>([
    [
      USER_1,
      {
        id: USER_1,
        name: 'Bilal Khan',
        email: 'bilal@example.com',
        avatarUrl: null,
        isVerified: true,
        freeAdsUsed: 0,
        createdAt: new Date(),
      },
    ],
  ]);
  const shops = new Map<string, any>();
  const subscriptions = new Map<string, any>();
  const verifications = new Map<string, any>();
  const payments = new Map<string, any>();
  const listings = new Map<string, any>();
  const notifications: any[] = [];
  const adminLogs: any[] = [];
  const moderationHistory: any[] = [];
  let seq = 1;
  const nextUuid = () => {
    const hex = (seq++).toString(16).padStart(12, '0');
    return `aaaaaaaa-aaaa-4aaa-8aaa-${hex}`;
  };

  const prisma: any = {
    $transaction: async (fn: (tx: any) => Promise<any>) => fn(prisma),
    user: {
      findUnique: async ({ where }: any) => users.get(where.id) ?? null,
      update: async ({ where, data }: any) => {
        const u = users.get(where.id);
        if (!u) throw new Error('User not found');
        if (data.freeAdsUsed?.increment) {
          u.freeAdsUsed += data.freeAdsUsed.increment;
        }
        return { ...u };
      },
    },
    category: {
      findFirst: async ({ where }: any) =>
        where.id === CAT_1 ? { id: CAT_1, name: 'Mobiles', slug: 'mobiles', parentId: null } : null,
    },
    appSetting: {
      findUnique: async ({ where }: any) => {
        if (where.key === 'listing_moderation') {
          return { value: { autoApprove: true, defaultExpiryDays: 30 } };
        }
        if (where.key === 'payment_config') {
          return { value: { adminWhatsapp: '+92 345 2652908' } };
        }
        return null;
      },
    },
    deviceToken: {
      findMany: async () => [],
    },
    notification: {
      create: async ({ data }: any) => {
        const n = { id: nextUuid(), ...data, isRead: false, createdAt: new Date() };
        notifications.push(n);
        return n;
      },
    },
    adminLog: {
      create: async ({ data }: any) => {
        adminLogs.push(data);
        return data;
      },
    },
    moderationHistory: {
      create: async ({ data }: any) => {
        moderationHistory.push(data);
        return data;
      },
    },
    shop: {
      findUnique: async ({ where }: any) => {
        if (where.id) return shops.get(where.id) ?? null;
        if (where.ownerId) {
          return Array.from(shops.values()).find((s) => s.ownerId === where.ownerId) ?? null;
        }
        return null;
      },
      findMany: async ({ where }: any) => {
        const now = new Date();
        return Array.from(shops.values()).filter((s) => {
          if (where?.approvalStatus && s.approvalStatus !== where.approvalStatus) return false;
          if (where?.subscriptionStatus && s.subscriptionStatus !== where.subscriptionStatus) return false;
          if (
            where?.isTemporarilyDeactivated !== undefined &&
            s.isTemporarilyDeactivated !== where.isTemporarilyDeactivated
          ) {
            return false;
          }
          if (where?.subscriptionExpiresAt?.gt) {
            if (!s.subscriptionExpiresAt || s.subscriptionExpiresAt <= where.subscriptionExpiresAt.gt) {
              return false;
            }
          }
          if (where?.subscriptionExpiresAt?.not === null && s.subscriptionExpiresAt === null) {
            return false;
          }
          return true;
        });
      },
      create: async ({ data }: any) => {
        const id = nextUuid();
        const shop = {
          id,
          ...data,
          isTemporarilyDeactivated: false,
          verificationStatus: ShopVerificationStatus.NOT_SUBMITTED,
          verificationRejectionReason: null,
          deactivatedAt: null,
          subscriptionStartedAt: null,
          subscriptionExpiresAt: null,
          reminder7DaySentFor: null,
          reminder1DaySentFor: null,
          expiredNoticeSentFor: null,
          rejectionReason: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        shops.set(id, shop);
        return { ...shop };
      },
      update: async ({ where, data }: any) => {
        const shop = shops.get(where.id);
        if (!shop) throw new Error('Shop not found');
        Object.assign(shop, data, { updatedAt: new Date() });
        return { ...shop };
      },
    },
    shopSubscription: {
      findFirst: async ({ where }: any) => {
        const matches = Array.from(subscriptions.values())
          .filter((sub) => {
            if (where?.shopId && sub.shopId !== where.shopId) return false;
            if (where?.status && sub.status !== where.status) return false;
            if (where?.isRenewal !== undefined && sub.isRenewal !== where.isRenewal) return false;
            return true;
          })
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        if (!matches[0]) return null;
        return {
          ...matches[0],
          payments: Array.from(payments.values()).filter((p) => p.shopSubscriptionId === matches[0].id),
        };
      },
      findMany: async ({ where }: any) =>
        Array.from(subscriptions.values())
          .filter((sub) => sub.shopId === where.shopId)
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .map((sub) => ({
            ...sub,
            payments: Array.from(payments.values()).filter((p) => p.shopSubscriptionId === sub.id),
          })),
      create: async ({ data }: any) => {
        const id = nextUuid();
        const sub = {
          id,
          ...data,
          startsAt: null,
          expiresAt: null,
          approvedById: null,
          approvedAt: null,
          rejectedReason: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        subscriptions.set(id, sub);
        return { ...sub };
      },
      update: async ({ where, data }: any) => {
        const sub = subscriptions.get(where.id);
        if (!sub) throw new Error('Sub not found');
        Object.assign(sub, data, { updatedAt: new Date() });
        return { ...sub };
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (const sub of subscriptions.values()) {
          if (sub.shopId === where.shopId && sub.status === where.status) {
            Object.assign(sub, data);
            count++;
          }
        }
        return { count };
      },
    },
    shopVerification: {
      findFirst: async ({ where, select }: any) => {
        const matches = Array.from(verifications.values())
          .filter((v) => v.shopId === where.shopId)
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        const row = matches[0];
        if (!row) return null;
        if (!select) return { ...row };
        const projected: Record<string, any> = {};
        for (const [key, enabled] of Object.entries(select)) {
          if (enabled) projected[key] = row[key];
        }
        return projected;
      },
      create: async ({ data }: any) => {
        const id = nextUuid();
        const rec = {
          id,
          ...data,
          rejectionReason: null,
          reviewedById: null,
          reviewedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        verifications.set(id, rec);
        return { ...rec };
      },
      update: async ({ where, data }: any) => {
        const rec = verifications.get(where.id);
        if (!rec) throw new Error('Verification not found');
        Object.assign(rec, data, { updatedAt: new Date() });
        return { ...rec };
      },
    },
    payment: {
      findFirst: async ({ where }: any) => {
        return (
          Array.from(payments.values()).find((p) => {
            if (where?.referenceCode?.equals) {
              return (p.referenceCode ?? '').toLowerCase() === where.referenceCode.equals.toLowerCase();
            }
            if (where?.receiptHash && p.receiptHash !== where.receiptHash) return false;
            if (where?.listingId && p.listingId !== where.listingId) return false;
            if (where?.purpose && p.purpose !== where.purpose) return false;
            if (where?.status && p.status !== where.status) return false;
            return true;
          }) ?? null
        );
      },
      findUnique: async ({ where }: any) => {
        const p = payments.get(where.id);
        if (!p) return null;
        return {
          ...p,
          package: null,
          shop: p.shopId ? shops.get(p.shopId) ?? null : null,
          shopSubscription: p.shopSubscriptionId ? subscriptions.get(p.shopSubscriptionId) ?? null : null,
          listing: p.listingId ? listings.get(p.listingId) ?? null : null,
        };
      },
      create: async ({ data }: any) => {
        const id = nextUuid();
        const payment = {
          id,
          ...data,
          verifiedById: null,
          verifiedAt: null,
          rejectionReason: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        payments.set(id, payment);
        return { ...payment };
      },
      update: async ({ where, data }: any) => {
        const p = payments.get(where.id);
        if (!p) throw new Error('Payment not found');
        Object.assign(p, data, { updatedAt: new Date() });
        return { ...p };
      },
    },
    listing: {
      findFirst: async ({ where }: any) => {
        return (
          Array.from(listings.values()).find((l) => {
            if (where?.id && l.id !== where.id) return false;
            if (where?.sellerId && l.sellerId !== where.sellerId) return false;
            if (where?.deletedAt === null && l.deletedAt !== null) return false;
            return true;
          }) ?? null
        );
      },
      findUnique: async ({ where }: any) => listings.get(where.id) ?? null,
      findMany: async ({ where }: any) =>
        Array.from(listings.values()).filter((l) => {
          if (where?.shopId && l.shopId !== where.shopId) return false;
          if (where?.visibility && l.visibility !== where.visibility) return false;
          if (where?.status && l.status !== where.status) return false;
          if (where?.deletedAt === null && l.deletedAt !== null) return false;
          return true;
        }),
      create: async ({ data }: any) => {
        const id = nextUuid();
        const user = users.get(data.sellerId);
        const listing = {
          id,
          ...data,
          visibility: data.visibility ?? 'MARKETPLACE',
          shopId: data.shopId ?? null,
          brand: data.brand ?? null,
          isFeatured: false,
          isNegotiable: data.isNegotiable ?? false,
          latitude: data.latitude ?? null,
          longitude: data.longitude ?? null,
          listingLanguage: data.listingLanguage ?? 'en',
          titleUr: data.titleUr ?? null,
          descriptionUr: data.descriptionUr ?? null,
          videoUrl: null,
          videoDurationSeconds: data.videoDurationSeconds ?? null,
          announcementColor: data.announcementColor ?? null,
          viewsCount: 0,
          deletedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          seller: user,
          category: { id: CAT_1, name: 'Mobiles', slug: 'mobiles' },
          subcategory: null,
          images: [],
          attributes: [],
        };
        listings.set(id, listing);
        return { ...listing };
      },
      update: async ({ where, data }: any) => {
        const l = listings.get(where.id);
        if (!l) throw new Error('Listing not found');
        Object.assign(l, data, { updatedAt: new Date() });
        return { ...l };
      },
    },
  };

  return {
    prisma: prisma as PrismaClient,
    stores: { users, shops, subscriptions, payments, listings, notifications },
  };
}

test('Shop subscription lifecycle: apply, duplicate check, admin activation, expiry, renewal', async () => {
  const { prisma, stores } = createInMemoryPrismaMock();
  const shopService = new ShopService(prisma);
  const adminService = new AdminService(prisma);

  const shop = await shopService.applyForShop(USER_1, {
    name: 'Khan Electronics',
    category: 'Electronics',
    city: 'Lakki Marwat',
    description: 'Genuine smartphones and accessories in Lakki Marwat.',
    contactPhone: '03001234567',
    referenceCode: 'TXN-SHOP-001',
    proofUrl: 'https://cdn.example.com/receipt-shop-001.jpg',
  });

  assert.equal(shop.approvalStatus, ShopApprovalStatus.PENDING);
  assert.equal(shop.subscriptionStatus, ShopSubscriptionStatus.PENDING);

  // Hidden from public before approval
  const publicBefore = await shopService.listPublicShops({});
  assert.equal(publicBefore.shops.length, 0);

  // Blocked from adding shop products before approval
  await assert.rejects(
    () =>
      shopService.createShopProduct(USER_1, shop.id, {
        title: 'iPhone 14 Pro',
        price: 220000,
        categoryId: CAT_1,
        condition: ListingCondition.NEW,
        description: 'Brand new PTA approved phone',
        province: 'KP',
        district: 'Lakki Marwat',
        area: 'Main Bazar',
      }),
    /active approved shop subscription/i,
  );

  // Admin approves the Rs. 300 payment -> activates shop & 30-day subscription
  const payment = Array.from(stores.payments.values())[0];
  assert.equal(payment.purpose, PaymentPurpose.SHOP_APPLICATION);
  assert.equal(Number(payment.amount), 300);

  await adminService.verifyPayment(payment.id, ADMIN_1, {
    status: PaymentStatus.VERIFIED,
  });

  const subInfo = await shopService.getMySubscription(USER_1);
  assert.equal(subInfo.isSubscriptionActive, true);
  assert.equal(subInfo.unlimitedAds, true);
  assert.equal(subInfo.daysRemaining, 30);

  const publicAfter = await shopService.listPublicShops({});
  assert.equal(publicAfter.shops.length, 1);

  // Unlimited shop products allowed while active
  const product = await shopService.createShopProduct(USER_1, shop.id, {
    title: 'Samsung S24',
    price: 240000,
    categoryId: CAT_1,
    condition: ListingCondition.NEW,
    description: 'Box pack Samsung S24',
    province: 'KP',
    district: 'Lakki Marwat',
    area: 'Main Bazar',
  });
  assert.equal(product.title, 'Samsung S24');

  // Reminder 7 days before expiry
  const activeShop = stores.shops.get(shop.id);
  const sixDaysOut = new Date(
    activeShop.subscriptionExpiresAt.getTime() - 6 * 24 * 60 * 60 * 1000,
  );
  const reminder7 = await runShopSubscriptionChecks(prisma, sixDaysOut);
  assert.equal(reminder7.reminders7DaySent, 1);

  // Reminder 1 day before expiry
  const halfDayOut = new Date(
    activeShop.subscriptionExpiresAt.getTime() - 12 * 60 * 60 * 1000,
  );
  const reminder1 = await runShopSubscriptionChecks(prisma, halfDayOut);
  assert.equal(reminder1.reminders1DaySent, 1);

  // Expiry check -> temporarily deactivates shop, preserves products
  const afterExpiry = new Date(activeShop.subscriptionExpiresAt.getTime() + 1000);
  const expiredSummary = await runShopSubscriptionChecks(prisma, afterExpiry);
  assert.equal(expiredSummary.expiredCount, 1);
  assert.equal(stores.shops.get(shop.id).isTemporarilyDeactivated, true);
  assert.equal(stores.shops.get(shop.id).subscriptionStatus, ShopSubscriptionStatus.EXPIRED);
  assert.equal(stores.listings.has(product.id), true); // Data preserved!

  const publicAfterExpiry = await shopService.listPublicShops({});
  assert.equal(publicAfterExpiry.shops.length, 0);

  // Duplicate receipt protection on renewal
  await assert.rejects(
    () =>
      shopService.renewSubscription(USER_1, {
        referenceCode: 'TXN-SHOP-001',
        proofUrl: 'https://cdn.example.com/receipt-shop-002.jpg',
      }),
    /Duplicate payment reference/i,
  );

  // Valid renewal submission stays inactive until admin approval
  const renewal = await shopService.renewSubscription(USER_1, {
    referenceCode: 'TXN-RENEW-002',
    proofUrl: 'https://cdn.example.com/receipt-renew-002.jpg',
  });
  assert.equal(stores.shops.get(shop.id).isTemporarilyDeactivated, true);

  await adminService.verifyPayment(renewal.payment.id, ADMIN_1, {
    status: PaymentStatus.VERIFIED,
  });

  const subAfterRenew = await shopService.getMySubscription(USER_1);
  assert.equal(subAfterRenew.isSubscriptionActive, true);
  assert.equal(subAfterRenew.shop.isTemporarilyDeactivated, false);
  assert.ok(
    stores.notifications.some((n) => n.type === NotificationType.SHOP_SUBSCRIPTION_RENEWED),
  );
});

test('Normal user 5 free ads quota + 6th Rs. 50 paid ad + active shop unlimited bypass', async () => {
  const { prisma, stores } = createInMemoryPrismaMock();
  const listingService = new ListingService(prisma);
  const paymentService = new PaymentService(prisma);
  const adminService = new AdminService(prisma);
  const shopService = new ShopService(prisma);

  const baseInput = {
    categoryId: CAT_1,
    title: 'Phone for sale',
    description: 'Clean condition mobile phone',
    price: 35000,
    condition: ListingCondition.USED,
    isNegotiable: false,
    province: 'KP',
    district: 'Lakki Marwat',
    area: 'Serai Naurang',
    sameAsContactWhatsapp: true,
    listingLanguage: 'en' as const,
  };

  // First 5 ads are free
  for (let i = 1; i <= 5; i++) {
    const res = await listingService.createListing(USER_1, {
      ...baseInput,
      title: `Free Ad #${i}`,
    });
    assert.equal(res.paymentRequired, false);
    assert.equal(res.status, ListingStatus.APPROVED);
  }

  const quotaAfter5 = await listingService.getUserAdQuota(USER_1);
  assert.equal(quotaAfter5.freeAdsUsed, 5);
  assert.equal(quotaAfter5.remainingFreeAds, 0);
  assert.equal(quotaAfter5.requiresPaymentForNextAd, true);

  // 6th ad requires Rs. 50 payment and remains PENDING_PAYMENT
  const sixth = await listingService.createListing(USER_1, {
    ...baseInput,
    title: 'Paid Ad #6',
  });
  assert.equal(sixth.paymentRequired, true);
  assert.equal(sixth.feePkr, 50);
  assert.equal(sixth.status, ListingStatus.PENDING_PAYMENT);
  assert.ok(sixth.adReferenceId?.startsWith('LM-AD-'));

  // Cannot approve PENDING_PAYMENT listing before payment verification
  await assert.rejects(
    () =>
      adminService.moderateListing(sixth.id, ADMIN_1, {
        status: ListingStatus.APPROVED,
      }),
    /payment verification/i,
  );

  // Submit Rs. 50 receipt
  const adPayment = await paymentService.submitAdPaymentReceipt(USER_1, {
    listingId: sixth.id,
    referenceCode: 'TXN-AD-006',
    proofUrl: 'https://cdn.example.com/receipt-ad-006.jpg',
  });
  assert.equal(adPayment.amount, 50);
  assert.equal(adPayment.status, PaymentStatus.PENDING);

  // Admin verifies Rs. 50 payment -> listing becomes APPROVED
  await adminService.verifyPayment(adPayment.id, ADMIN_1, {
    status: PaymentStatus.VERIFIED,
  });
  assert.equal(stores.listings.get(sixth.id).status, ListingStatus.APPROVED);

  // Once user has an active shop subscription, ads become unlimited with no Rs. 50 fee
  const shop = await shopService.applyForShop(USER_1, {
    name: 'Bilal Mobiles',
    category: 'Electronics',
    city: 'Lakki Marwat',
    description: 'Best mobile shop in town.',
    contactPhone: '03001234567',
    referenceCode: 'TXN-SHOP-999',
    proofUrl: 'https://cdn.example.com/receipt-shop-999.jpg',
  });
  const shopPay = Array.from(stores.payments.values()).find(
    (p) => p.shopId === shop.id,
  );
  await adminService.verifyPayment(shopPay.id, ADMIN_1, {
    status: PaymentStatus.VERIFIED,
  });

  const quotaWithShop = await listingService.getUserAdQuota(USER_1);
  assert.equal(quotaWithShop.unlimitedAds, true);
  assert.equal(quotaWithShop.requiresPaymentForNextAd, false);

  const seventh = await listingService.createListing(USER_1, {
    ...baseInput,
    title: 'Shop Owner Free Unlimited Ad #7',
  });
  assert.equal(seventh.paymentRequired, false);
  assert.equal(seventh.status, ListingStatus.APPROVED);
});

test('Shop owner identity verification: private storage, pending, rejection, resubmission & admin blue tick', async () => {
  const { prisma } = createInMemoryPrismaMock();
  const shopService = new ShopService(prisma);

  // User without a shop cannot request verification
  await assert.rejects(
    () =>
      shopService.submitShopVerification(USER_1, {
        cnicFrontKey: 'front.jpg',
        cnicBackKey: 'back.jpg',
        selfieKey: 'selfie.jpg',
      }),
    /own a shop/i,
  );

  const shop = await shopService.applyForShop(USER_1, {
    name: 'Verified Tech Hub',
    category: 'Electronics',
    city: 'Lakki Marwat',
    description: 'Trusted electronics shop in Lakki Marwat.',
    contactPhone: '03001234567',
    referenceCode: 'TXN-VER-001',
    proofUrl: 'https://cdn.example.com/receipt-ver-001.jpg',
  });

  // Public URLs are rejected — only private storage keys allowed
  await assert.rejects(
    () =>
      shopService.submitShopVerification(USER_1, {
        cnicFrontKey: 'https://public.example.com/cnic.jpg',
        cnicBackKey: 'back.jpg',
        selfieKey: 'selfie.jpg',
      }),
    /private storage keys/i,
  );

  // Submit valid private keys
  const submitted = await shopService.submitShopVerification(USER_1, {
    cnicFrontKey: 'cnic_front_1.jpg',
    cnicBackKey: 'cnic_back_1.jpg',
    selfieKey: 'selfie_1.jpg',
  });
  assert.equal(submitted.status, ShopVerificationStatus.PENDING);

  const myStatus = await shopService.getMyShopVerification(USER_1);
  assert.equal(myStatus.verificationStatus, ShopVerificationStatus.PENDING);
  assert.equal(myStatus.isVerified, false);
  assert.equal((myStatus.latestSubmission as any).cnicFrontKey, undefined);

  // Admin rejects with reason
  await shopService.adminReviewShopVerification(shop.id, ADMIN_1, {
    status: 'REJECTED',
    rejectionReason: 'Selfie is blurry, please retake in good light.',
  });
  const afterReject = await shopService.getMyShopVerification(USER_1);
  assert.equal(afterReject.verificationStatus, ShopVerificationStatus.REJECTED);
  assert.equal(afterReject.isVerified, false);
  assert.match(afterReject.rejectionReason ?? '', /blurry/i);

  // Owner resubmits after rejection
  const resubmitted = await shopService.submitShopVerification(USER_1, {
    cnicFrontKey: 'cnic_front_2.jpg',
    cnicBackKey: 'cnic_back_2.jpg',
    selfieKey: 'selfie_2.jpg',
  });
  assert.equal(resubmitted.status, ShopVerificationStatus.PENDING);

  // Admin approves -> awards blue verification tick
  const approvedShop = await shopService.adminReviewShopVerification(
    shop.id,
    ADMIN_1,
    { status: 'VERIFIED' },
  );
  assert.equal(approvedShop.verificationStatus, ShopVerificationStatus.VERIFIED);
  assert.equal(approvedShop.isVerified, true);
});
