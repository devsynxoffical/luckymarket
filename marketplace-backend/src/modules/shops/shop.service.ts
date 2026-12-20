import {
  ListingStatus,
  ListingVisibility,
  NotificationType,
  PaymentPurpose,
  PaymentStatus,
  Prisma,
  PrismaClient,
  ShopApprovalStatus,
  ShopSubscriptionStatus,
  ShopVerificationStatus,
} from '@prisma/client';
import { FirebaseMessagingProvider } from '../../config/firebase';
import { AppError } from '../../middleware/error_handler';
import {
  assertNoDuplicateReceipt,
  computeReceiptHash,
  getMonetizationConfig,
  hasPaidActiveShopSubscription,
  isShopSubscriptionActive,
  SHOP_SUBSCRIPTION_DURATION_DAYS,
  SHOP_SUBSCRIPTION_FEE_PKR,
} from '../../utils/payment_receipt';
import { NotificationService } from '../notifications/notification.service';
import {
  AdminReviewShopInput,
  AdminReviewShopVerificationInput,
  ApplyShopInput,
  CreateShopInput,
  CreateShopProductInput,
  RenewShopSubscriptionInput,
  SearchShopsQuery,
  SubmitShopVerificationInput,
  UpdateShopInput,
  UpdateShopProductInput,
} from './shop.validation';

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class ShopService {
  private readonly notifications: NotificationService;

  constructor(
    private readonly prisma: PrismaClient,
    firebaseMessaging?: FirebaseMessagingProvider,
  ) {
    this.notifications = new NotificationService(prisma, firebaseMessaging);
  }

  async listPublicShops(query: SearchShopsQuery) {
    const q = query.q?.trim();
    const category = query.category?.trim();
    const city = query.city?.trim();
    const now = new Date();

    const activeShopFilter: Prisma.ShopWhereInput = {
      approvalStatus: ShopApprovalStatus.APPROVED,
      subscriptionStatus: ShopSubscriptionStatus.ACTIVE,
      isTemporarilyDeactivated: false,
      subscriptionExpiresAt: { gt: now },
    };

    const shops = await this.prisma.shop.findMany({
      where: {
        ...activeShopFilter,
        ...(category && category.toLowerCase() !== 'all'
          ? { category: { equals: category, mode: 'insensitive' } }
          : {}),
        ...(city ? { city: { contains: city, mode: 'insensitive' } } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { category: { contains: q, mode: 'insensitive' } },
                { city: { contains: q, mode: 'insensitive' } },
                {
                  listings: {
                    some: {
                      deletedAt: null,
                      status: ListingStatus.APPROVED,
                      visibility: ListingVisibility.SHOP_ONLY,
                      title: { contains: q, mode: 'insensitive' },
                    },
                  },
                },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
    });

    const products = q
      ? await this.prisma.listing.findMany({
          where: {
            deletedAt: null,
            status: ListingStatus.APPROVED,
            visibility: ListingVisibility.SHOP_ONLY,
            shop: {
              ...activeShopFilter,
              ...(category && category.toLowerCase() !== 'all'
                ? { category: { equals: category, mode: 'insensitive' } }
                : {}),
            },
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              { description: { contains: q, mode: 'insensitive' } },
              { brand: { contains: q, mode: 'insensitive' } },
            ],
          },
          include: {
            shop: { select: { id: true, name: true, city: true } },
            images: { orderBy: { sortOrder: 'asc' } },
          },
          orderBy: { createdAt: 'desc' },
          take: 40,
        })
      : [];

    return { shops, products };
  }

  async getMyShop(ownerId: string) {
    const shop = await this.prisma.shop.findUnique({ where: { ownerId } });
    if (!shop) {
      throw new AppError(404, 'Shop not found');
    }
    return shop;
  }

  async applyForShop(ownerId: string, input: ApplyShopInput) {
    return this.createShop(ownerId, input);
  }

  async createShop(ownerId: string, input: CreateShopInput) {
    const existing = await this.prisma.shop.findUnique({ where: { ownerId } });
    if (existing) {
      throw new AppError(409, 'User already owns a shop');
    }
    const ownerUser = await this.prisma.user.findUnique({
      where: { id: ownerId },
      select: { verificationStatus: true, isVerified: true },
    });
    const isOwnerAlreadyVerified =
      ownerUser?.verificationStatus === ShopVerificationStatus.VERIFIED;

    const receiptHash = computeReceiptHash(input.proofUrl, input.receiptHash);
    if (input.referenceCode || receiptHash) {
      await assertNoDuplicateReceipt(this.prisma, input.referenceCode, receiptHash);
    }

    const config = await getMonetizationConfig(this.prisma);
    const hasReceipt = Boolean(input.referenceCode && input.proofUrl);
    if (config.requireShopPaymentOnApply && !hasReceipt) {
      throw new AppError(
        400,
        `Payment receipt (PKR ${config.shopSubscriptionFeePkr}) is required to apply for a shop.`,
      );
    }
    const result = await this.prisma.$transaction(async (tx) => {
      const shop = await tx.shop.create({
        data: {
          ownerId,
          name: input.name,
          category: input.category,
          city: input.city,
          address: input.address ?? null,
          description: input.description,
          contactPhone: input.contactPhone,
          logoUrl: input.logoUrl ?? null,
          coverUrl: input.coverUrl ?? null,
          approvalStatus: hasReceipt
            ? ShopApprovalStatus.PENDING
            : ShopApprovalStatus.APPROVED,
          subscriptionStatus: hasReceipt
            ? ShopSubscriptionStatus.PENDING
            : ShopSubscriptionStatus.ACTIVE,
          isVerified: isOwnerAlreadyVerified,
          verificationStatus: isOwnerAlreadyVerified
            ? ShopVerificationStatus.VERIFIED
            : ShopVerificationStatus.NOT_SUBMITTED,
        },
      });

      let subscription = null;
      let payment = null;
      if (input.referenceCode && input.proofUrl) {
        subscription = await tx.shopSubscription.create({
          data: {
            shopId: shop.id,
            userId: ownerId,
            amount: new Prisma.Decimal(config.shopSubscriptionFeePkr),
            currency: 'PKR',
            durationDays: config.shopSubscriptionDurationDays,
            status: ShopSubscriptionStatus.PENDING,
            isRenewal: false,
          },
        });
        payment = await tx.payment.create({
          data: {
            userId: ownerId,
            shopId: shop.id,
            shopSubscriptionId: subscription.id,
            purpose: PaymentPurpose.SHOP_APPLICATION,
            amount: new Prisma.Decimal(config.shopSubscriptionFeePkr),
            currency: 'PKR',
            status: PaymentStatus.PENDING,
            referenceCode: input.referenceCode.trim(),
            proofUrl: input.proofUrl.trim(),
            receiptHash,
          },
        });
      }

      return { shop, subscription, payment };
    });

    if (result.payment) {
      await this.notifications.createAndDispatch({
        userId: ownerId,
        type: NotificationType.PAYMENT_SUBMITTED,
        title: 'Shop Application Submitted',
        body: `Your Rs. ${config.shopSubscriptionFeePkr} payment receipt (${result.payment.referenceCode}) for "${result.shop.name}" is pending admin verification.`,
        data: { shopId: result.shop.id, paymentId: result.payment.id },
      });
    }

    return result.shop;
  }

  async getMySubscription(ownerId: string) {
    const shop = await this.prisma.shop.findUnique({ where: { ownerId } });
    if (!shop) {
      throw new AppError(404, 'Shop not found');
    }

    const latestSubscription = await this.prisma.shopSubscription.findFirst({
      where: { shopId: shop.id },
      orderBy: { createdAt: 'desc' },
      include: { payments: { orderBy: { createdAt: 'desc' }, take: 1 } },
    });

    const now = new Date();
    const config = await getMonetizationConfig(this.prisma);
    const active = isShopSubscriptionActive(shop, now);
    const hasPaidActive = hasPaidActiveShopSubscription(shop, now);
    const daysRemaining =
      shop.subscriptionExpiresAt && shop.subscriptionExpiresAt.getTime() > now.getTime()
        ? Math.ceil(
            (shop.subscriptionExpiresAt.getTime() - now.getTime()) /
              (1000 * 60 * 60 * 24),
          )
        : 0;

    return {
      shop,
      latestSubscription,
      isSubscriptionActive: active,
      daysRemaining,
      feePkr: config.shopSubscriptionFeePkr,
      durationDays: config.shopSubscriptionDurationDays,
      unlimitedAds: hasPaidActive,
    };
  }

  async getMySubscriptionHistory(ownerId: string) {
    const shop = await this.prisma.shop.findUnique({ where: { ownerId } });
    if (!shop) {
      throw new AppError(404, 'Shop not found');
    }

    const subscriptions = await this.prisma.shopSubscription.findMany({
      where: { shopId: shop.id },
      orderBy: { createdAt: 'desc' },
      include: {
        payments: { orderBy: { createdAt: 'desc' } },
      },
    });

    return { shopId: shop.id, subscriptions };
  }

  async renewSubscription(ownerId: string, input: RenewShopSubscriptionInput) {
    const shop = await this.prisma.shop.findUnique({ where: { ownerId } });
    if (!shop) {
      throw new AppError(404, 'Shop not found');
    }

    const pendingRenewal = await this.prisma.shopSubscription.findFirst({
      where: {
        shopId: shop.id,
        status: ShopSubscriptionStatus.PENDING,
        isRenewal: true,
      },
    });
    if (pendingRenewal) {
      throw new AppError(
        409,
        'A subscription renewal request is already pending admin verification',
      );
    }

    const config = await getMonetizationConfig(this.prisma);
    const receiptHash = computeReceiptHash(input.proofUrl, input.receiptHash);
    await assertNoDuplicateReceipt(this.prisma, input.referenceCode, receiptHash);

    const result = await this.prisma.$transaction(async (tx) => {
      const subscription = await tx.shopSubscription.create({
        data: {
          shopId: shop.id,
          userId: ownerId,
          amount: new Prisma.Decimal(config.shopSubscriptionFeePkr),
          currency: 'PKR',
          durationDays: config.shopSubscriptionDurationDays,
          status: ShopSubscriptionStatus.PENDING,
          isRenewal: true,
        },
      });
      const payment = await tx.payment.create({
        data: {
          userId: ownerId,
          shopId: shop.id,
          shopSubscriptionId: subscription.id,
          purpose: PaymentPurpose.SHOP_RENEWAL,
          amount: new Prisma.Decimal(config.shopSubscriptionFeePkr),
          currency: 'PKR',
          status: PaymentStatus.PENDING,
          referenceCode: input.referenceCode.trim(),
          proofUrl: input.proofUrl.trim(),
          receiptHash,
        },
      });
      return { subscription, payment };
    });

    await this.notifications.createAndDispatch({
      userId: ownerId,
      type: NotificationType.PAYMENT_SUBMITTED,
      title: 'Shop Renewal Submitted',
      body: `Your Rs. ${config.shopSubscriptionFeePkr} renewal receipt (${result.payment.referenceCode}) is pending admin approval.`,
      data: {
        shopId: shop.id,
        subscriptionId: result.subscription.id,
        paymentId: result.payment.id,
      },
    });

    return result;
  }

  async updateShop(ownerId: string, shopId: string, input: UpdateShopInput) {
    if (!uuidRegex.test(shopId)) throw new AppError(400, 'Invalid shop ID');
    const shop = await this.prisma.shop.findUnique({ where: { id: shopId } });
    if (!shop) throw new AppError(404, 'Shop not found');
    if (shop.ownerId !== ownerId) {
      throw new AppError(403, 'You can only update your own shop');
    }
    return this.prisma.shop.update({
      where: { id: shopId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.city !== undefined ? { city: input.city } : {}),
        ...(input.address !== undefined ? { address: input.address } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.contactPhone !== undefined ? { contactPhone: input.contactPhone } : {}),
        ...(input.logoUrl !== undefined ? { logoUrl: input.logoUrl } : {}),
        ...(input.coverUrl !== undefined ? { coverUrl: input.coverUrl } : {}),
      },
    });
  }

  async getShopProfile(shopId: string, viewerUserId?: string) {
    if (!uuidRegex.test(shopId)) throw new AppError(400, 'Invalid shop ID');
    const shop = await this.prisma.shop.findUnique({ where: { id: shopId } });
    if (!shop) throw new AppError(404, 'Shop not found');
    const isOwner = shop.ownerId === viewerUserId;
    if (!isOwner && !isShopSubscriptionActive(shop)) {
      throw new AppError(404, 'Shop not found');
    }

    const products = await this.prisma.listing.findMany({
      where: {
        shopId,
        deletedAt: null,
        visibility: ListingVisibility.SHOP_ONLY,
        status: ListingStatus.APPROVED,
      },
      include: { images: { orderBy: { sortOrder: 'asc' } } },
      orderBy: { createdAt: 'desc' },
    });

    return { shop, products };
  }

  async listOwnerShopProducts(ownerId: string, shopId: string) {
    if (!uuidRegex.test(shopId)) throw new AppError(400, 'Invalid shop ID');
    const shop = await this.prisma.shop.findUnique({ where: { id: shopId } });
    if (!shop) throw new AppError(404, 'Shop not found');
    if (shop.ownerId !== ownerId) {
      throw new AppError(403, 'Only the shop owner can manage shop products');
    }

    return this.prisma.listing.findMany({
      where: {
        shopId,
        sellerId: ownerId,
        deletedAt: null,
        visibility: ListingVisibility.SHOP_ONLY,
      },
      include: { images: { orderBy: { sortOrder: 'asc' } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createShopProduct(
    ownerId: string,
    shopId: string,
    input: CreateShopProductInput,
  ) {
    if (!uuidRegex.test(shopId)) throw new AppError(400, 'Invalid shop ID');
    const shop = await this.prisma.shop.findUnique({ where: { id: shopId } });
    if (!shop) throw new AppError(404, 'Shop not found');
    if (shop.ownerId !== ownerId) {
      throw new AppError(403, 'Only the shop owner can add shop products');
    }
    const config = await getMonetizationConfig(this.prisma);
    if (!isShopSubscriptionActive(shop)) {
      throw new AppError(
        403,
        `An active approved shop subscription (PKR ${config.shopSubscriptionFeePkr} / ${config.shopSubscriptionDurationDays} days) is required to publish shop products`,
      );
    }

    if (typeof this.prisma.listing.count === 'function') {
      const since = new Date();
      since.setHours(0, 0, 0, 0);
      const todayShopPosts = await this.prisma.listing.count({
        where: {
          shopId,
          visibility: ListingVisibility.SHOP_ONLY,
          deletedAt: null,
          createdAt: { gte: since },
        },
      });
      if (todayShopPosts >= config.shopDailyPostLimit) {
        throw new AppError(
          429,
          `Daily shop posting limit (${config.shopDailyPostLimit} products/day) reached. Try again tomorrow.`,
        );
      }
    }

    if (!shop.subscriptionExpiresAt) {
      const existingCount = await this.prisma.listing.count({
        where: {
          shopId: shop.id,
          visibility: ListingVisibility.SHOP_ONLY,
          deletedAt: null,
        },
      });
      if (existingCount >= config.freeShopProductsLimit) {
        await this.prisma.shop.update({
          where: { id: shop.id },
          data: { subscriptionStatus: ShopSubscriptionStatus.EXPIRED },
        });
        await this.notifications.createAndDispatch({
          userId: ownerId,
          type: NotificationType.PAYMENT_REQUIRED,
          title: 'Shop Subscription Required',
          body: `Free ${config.freeShopProductsLimit}-listing limit reached for "${shop.name}". Pay PKR ${config.shopSubscriptionFeePkr}/month to reactivate your shop. All your shop and product data is safe.`,
          data: { shopId: shop.id },
        });
        throw new AppError(
          403,
          `Free ${config.freeShopProductsLimit}-listing limit reached. Pay PKR ${config.shopSubscriptionFeePkr}/month subscription to reactivate your shop.`,
        );
      }
    }

    const category = await this.prisma.category.findFirst({
      where: { id: input.categoryId, isActive: true },
      select: { id: true },
    });
    if (!category) {
      throw new AppError(404, 'Selected category does not exist or is inactive');
    }

    return this.prisma.listing.create({
      data: {
        sellerId: ownerId,
        shopId: shop.id,
        categoryId: input.categoryId,
        visibility: ListingVisibility.SHOP_ONLY,
        status: ListingStatus.APPROVED,
        title: input.title,
        description: input.description,
        price: new Prisma.Decimal(input.price),
        condition: input.condition,
        brand: input.brand ?? null,
        province: input.province,
        district: input.district,
        area: input.area,
        contactPhone: input.contactPhone ?? shop.contactPhone,
      },
      include: { images: { orderBy: { sortOrder: 'asc' } } },
    });
  }

  async updateShopProduct(
    ownerId: string,
    shopId: string,
    productId: string,
    input: UpdateShopProductInput,
  ) {
    if (!uuidRegex.test(shopId) || !uuidRegex.test(productId)) {
      throw new AppError(400, 'Invalid shop or product ID');
    }
    const product = await this.prisma.listing.findFirst({
      where: {
        id: productId,
        shopId,
        deletedAt: null,
        visibility: ListingVisibility.SHOP_ONLY,
      },
    });
    if (!product) throw new AppError(404, 'Shop product not found');
    if (product.sellerId !== ownerId) {
      throw new AppError(403, 'Only the shop owner can edit this product');
    }

    if (input.categoryId !== undefined) {
      const category = await this.prisma.category.findFirst({
        where: { id: input.categoryId, isActive: true },
        select: { id: true },
      });
      if (!category) {
        throw new AppError(404, 'Selected category does not exist or is inactive');
      }
    }

    return this.prisma.listing.update({
      where: { id: productId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.price !== undefined ? { price: new Prisma.Decimal(input.price) } : {}),
        ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
        ...(input.condition !== undefined ? { condition: input.condition } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.province !== undefined ? { province: input.province } : {}),
        ...(input.district !== undefined ? { district: input.district } : {}),
        ...(input.area !== undefined ? { area: input.area } : {}),
        ...(input.brand !== undefined ? { brand: input.brand } : {}),
        ...(input.contactPhone !== undefined ? { contactPhone: input.contactPhone } : {}),
      },
      include: { images: { orderBy: { sortOrder: 'asc' } } },
    });
  }

  async deleteShopProduct(ownerId: string, shopId: string, productId: string) {
    if (!uuidRegex.test(shopId) || !uuidRegex.test(productId)) {
      throw new AppError(400, 'Invalid shop or product ID');
    }
    const product = await this.prisma.listing.findFirst({
      where: {
        id: productId,
        shopId,
        deletedAt: null,
        visibility: ListingVisibility.SHOP_ONLY,
      },
    });
    if (!product) throw new AppError(404, 'Shop product not found');
    if (product.sellerId !== ownerId) {
      throw new AppError(403, 'Only the shop owner can delete this product');
    }

    await this.prisma.listing.update({
      where: { id: productId },
      data: { deletedAt: new Date() },
    });
    return { deleted: true };
  }

  async reviewShop(
    shopId: string,
    input: AdminReviewShopInput,
    adminId?: string,
  ) {
    if (!uuidRegex.test(shopId)) throw new AppError(400, 'Invalid shop ID');
    const shop = await this.prisma.shop.findUnique({ where: { id: shopId } });
    if (!shop) throw new AppError(404, 'Shop not found');

    const config = await getMonetizationConfig(this.prisma);
    const now = new Date();
    const isApproved = input.approvalStatus === ShopApprovalStatus.APPROVED;
    const isRejected = input.approvalStatus === ShopApprovalStatus.REJECTED;
    const expiresAt = new Date(
      now.getTime() + config.shopSubscriptionDurationDays * 24 * 60 * 60 * 1000,
    );

    const updated = await this.prisma.shop.update({
      where: { id: shopId },
      data: {
        approvalStatus: input.approvalStatus,
        isVerified: isApproved ? input.isVerified : false,
        ...(isApproved
          ? {
              subscriptionStatus: ShopSubscriptionStatus.ACTIVE,
              subscriptionStartedAt: now,
              subscriptionExpiresAt: expiresAt,
              isTemporarilyDeactivated: false,
              deactivatedAt: null,
              rejectionReason: null,
            }
          : isRejected
            ? {
                subscriptionStatus: ShopSubscriptionStatus.REJECTED,
                rejectionReason: input.rejectionReason ?? null,
              }
            : {}),
      },
    });

    if (adminId && typeof this.prisma.adminLog?.create === 'function') {
      await this.prisma.adminLog.create({
        data: {
          adminId,
          action: 'SHOP_REVIEWED',
          targetType: 'SHOP',
          targetId: shopId,
          metadata: {
            previousStatus: shop.approvalStatus,
            newStatus: input.approvalStatus,
            isVerified: updated.isVerified,
            rejectionReason: input.rejectionReason ?? null,
          } as Prisma.InputJsonValue,
        },
      });
    }

    if (isApproved || isRejected) {
      await this.notifications.createAndDispatch({
        userId: shop.ownerId,
        type: isApproved
          ? NotificationType.SHOP_APPROVED
          : NotificationType.SHOP_REJECTED,
        title: isApproved ? 'Shop Approved' : 'Shop Rejected',
        body: isApproved
          ? `Your shop "${shop.name}" is now active for ${config.shopSubscriptionDurationDays} days!`
          : `Your shop "${shop.name}" was rejected.${input.rejectionReason ? ` Reason: ${input.rejectionReason}` : ''}`,
        data: { shopId: shop.id },
      });
    }

    return updated;
  }

  private normalizePrivateKey(rawKey: string, prefix: string): string {
    const trimmed = rawKey.trim();
    if (/^https?:\/\//i.test(trimmed)) {
      throw new AppError(
        400,
        'Identity documents must be stored as private storage keys, not public URLs',
      );
    }
    return trimmed.startsWith('private/kyc/')
      ? trimmed
      : `private/kyc/${prefix}/${trimmed.replace(/^\/+/, '')}`;
  }

  async submitShopVerification(
    ownerId: string,
    input: SubmitShopVerificationInput,
  ) {
    const shop = await this.prisma.shop.findUnique({ where: { ownerId } });
    if (!shop) {
      throw new AppError(
        403,
        'Only users who own a shop can request identity verification',
      );
    }
    if (shop.verificationStatus === ShopVerificationStatus.VERIFIED) {
      throw new AppError(409, 'Your shop is already verified');
    }
    if (shop.verificationStatus === ShopVerificationStatus.PENDING) {
      throw new AppError(
        409,
        'An identity verification request is already pending review',
      );
    }

    const cnicFrontKey = this.normalizePrivateKey(
      input.cnicFrontKey,
      `${shop.id}/cnic-front`,
    );
    const cnicBackKey = this.normalizePrivateKey(
      input.cnicBackKey,
      `${shop.id}/cnic-back`,
    );
    const selfieKey = this.normalizePrivateKey(
      input.selfieKey,
      `${shop.id}/selfie`,
    );

    const verification = await this.prisma.$transaction(async (tx) => {
      const record = await tx.shopVerification.create({
        data: {
          shopId: shop.id,
          ownerId,
          cnicFrontKey,
          cnicBackKey,
          selfieKey,
          status: ShopVerificationStatus.PENDING,
        },
      });
      await tx.shop.update({
        where: { id: shop.id },
        data: {
          verificationStatus: ShopVerificationStatus.PENDING,
          verificationRejectionReason: null,
        },
      });
      return record;
    });

    await this.notifications.createAndDispatch({
      userId: ownerId,
      type: NotificationType.ACCOUNT,
      title: 'Identity Verification Submitted',
      body: `Your CNIC & selfie documents for "${shop.name}" have been submitted and are pending admin review.`,
      data: { shopId: shop.id, verificationId: verification.id },
    });

    return {
      id: verification.id,
      shopId: shop.id,
      status: verification.status,
      createdAt: verification.createdAt,
    };
  }

  async getMyShopVerification(ownerId: string) {
    const shop = await this.prisma.shop.findUnique({ where: { ownerId } });
    if (!shop) {
      throw new AppError(404, 'Shop not found');
    }

    const latest = await this.prisma.shopVerification.findFirst({
      where: { shopId: shop.id },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        status: true,
        rejectionReason: true,
        reviewedAt: true,
        createdAt: true,
      },
    });

    return {
      shopId: shop.id,
      verificationStatus: shop.verificationStatus,
      isVerified: shop.isVerified,
      rejectionReason: shop.verificationRejectionReason,
      latestSubmission: latest,
    };
  }

  async adminGetShopVerification(shopId: string) {
    if (!uuidRegex.test(shopId)) throw new AppError(400, 'Invalid shop ID');
    const shop = await this.prisma.shop.findUnique({ where: { id: shopId } });
    if (!shop) throw new AppError(404, 'Shop not found');

    const latest = await this.prisma.shopVerification.findFirst({
      where: { shopId },
      orderBy: { createdAt: 'desc' },
    });

    return {
      shopId: shop.id,
      verificationStatus: shop.verificationStatus,
      isVerified: shop.isVerified,
      rejectionReason: shop.verificationRejectionReason,
      latestSubmission: latest,
    };
  }

  async adminReviewShopVerification(
    shopId: string,
    adminId: string,
    input: AdminReviewShopVerificationInput,
  ) {
    if (!uuidRegex.test(shopId)) throw new AppError(400, 'Invalid shop ID');
    const shop = await this.prisma.shop.findUnique({ where: { id: shopId } });
    if (!shop) throw new AppError(404, 'Shop not found');

    const latest = await this.prisma.shopVerification.findFirst({
      where: { shopId },
      orderBy: { createdAt: 'desc' },
    });
    if (!latest) {
      throw new AppError(404, 'No verification submission found for this shop');
    }

    const nextStatus =
      input.status === 'VERIFIED'
        ? ShopVerificationStatus.VERIFIED
        : ShopVerificationStatus.REJECTED;
    const isVerified = nextStatus === ShopVerificationStatus.VERIFIED;
    const rejectionReason =
      nextStatus === ShopVerificationStatus.REJECTED
        ? (input.rejectionReason?.trim() || 'Documents could not be verified')
        : null;
    const now = new Date();

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.shopVerification.update({
        where: { id: latest.id },
        data: {
          status: nextStatus,
          rejectionReason,
          reviewedById: adminId,
          reviewedAt: now,
        },
      });
      if (isVerified) {
        await tx.user.update({
          where: { id: shop.ownerId },
          data: {
            verificationStatus: ShopVerificationStatus.VERIFIED,
            isVerified: true,
            verificationRejectionReason: null,
          },
        });
      }
      const updatedShop = await tx.shop.update({
        where: { id: shopId },
        data: {
          verificationStatus: nextStatus,
          isVerified,
          verificationRejectionReason: rejectionReason,
        },
      });
      if (typeof tx.adminLog?.create === 'function') {
        await tx.adminLog.create({
          data: {
            adminId,
            action: 'SHOP_VERIFICATION_REVIEWED',
            targetType: 'SHOP',
            targetId: shopId,
            metadata: {
              status: nextStatus,
              rejectionReason,
            } as Prisma.InputJsonValue,
          },
        });
      }
      return updatedShop;
    });

    await this.notifications.createAndDispatch({
      userId: shop.ownerId,
      type: isVerified
        ? NotificationType.SHOP_APPROVED
        : NotificationType.ACCOUNT,
      title: isVerified
        ? 'Shop Identity Verified'
        : 'Identity Verification Rejected',
      body: isVerified
        ? `Congratulations! "${shop.name}" is now verified and displays the blue verification badge.`
        : `Your identity verification for "${shop.name}" was rejected. Reason: ${rejectionReason}`,
      data: { shopId: shop.id, verificationStatus: nextStatus },
    });

    return updated;
  }

  async submitUserVerification(
    userId: string,
    input: SubmitShopVerificationInput,
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, verificationStatus: true },
    });
    if (!user) throw new AppError(404, 'User not found');
    if (user.verificationStatus === ShopVerificationStatus.VERIFIED) {
      throw new AppError(409, 'Your identity is already verified');
    }
    if (user.verificationStatus === ShopVerificationStatus.PENDING) {
      throw new AppError(
        409,
        'An identity verification request is already pending review',
      );
    }

    const cnicFrontKey = this.normalizePrivateKey(
      input.cnicFrontKey,
      `users/${userId}/cnic-front`,
    );
    const cnicBackKey = this.normalizePrivateKey(
      input.cnicBackKey,
      `users/${userId}/cnic-back`,
    );
    const selfieKey = this.normalizePrivateKey(
      input.selfieKey,
      `users/${userId}/selfie`,
    );

    const verification = await this.prisma.$transaction(async (tx) => {
      const record = await tx.userVerification.create({
        data: {
          userId,
          cnicFrontKey,
          cnicBackKey,
          selfieKey,
          status: ShopVerificationStatus.PENDING,
        },
      });
      await tx.user.update({
        where: { id: userId },
        data: {
          verificationStatus: ShopVerificationStatus.PENDING,
          verificationRejectionReason: null,
        },
      });
      return record;
    });

    await this.notifications.createAndDispatch({
      userId,
      type: NotificationType.ACCOUNT,
      title: 'Identity Verification Submitted',
      body: 'Your CNIC & selfie documents have been submitted and are pending admin review.',
      data: { userId, verificationId: verification.id },
    });

    return {
      id: verification.id,
      userId,
      status: verification.status,
      createdAt: verification.createdAt,
    };
  }

  async getMyUserVerification(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        verificationStatus: true,
        isVerified: true,
        verificationRejectionReason: true,
      },
    });
    if (!user) throw new AppError(404, 'User not found');

    const latest = await this.prisma.userVerification.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        status: true,
        rejectionReason: true,
        reviewedAt: true,
        createdAt: true,
      },
    });

    return {
      userId: user.id,
      verificationStatus: user.verificationStatus,
      isVerified: user.isVerified,
      rejectionReason: user.verificationRejectionReason,
      latestSubmission: latest,
    };
  }

  async adminGetUserVerification(userId: string) {
    if (!uuidRegex.test(userId)) throw new AppError(400, 'Invalid user ID');
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        verificationStatus: true,
        isVerified: true,
        verificationRejectionReason: true,
      },
    });
    if (!user) throw new AppError(404, 'User not found');

    const latest = await this.prisma.userVerification.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    return {
      userId: user.id,
      verificationStatus: user.verificationStatus,
      isVerified: user.isVerified,
      rejectionReason: user.verificationRejectionReason,
      latestSubmission: latest,
    };
  }

  async adminReviewUserVerification(
    userId: string,
    adminId: string,
    input: AdminReviewShopVerificationInput,
  ) {
    if (!uuidRegex.test(userId)) throw new AppError(400, 'Invalid user ID');
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true },
    });
    if (!user) throw new AppError(404, 'User not found');

    const latest = await this.prisma.userVerification.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    if (!latest) {
      throw new AppError(404, 'No verification submission found for this user');
    }

    const nextStatus =
      input.status === 'VERIFIED'
        ? ShopVerificationStatus.VERIFIED
        : ShopVerificationStatus.REJECTED;
    const isVerified = nextStatus === ShopVerificationStatus.VERIFIED;
    const rejectionReason =
      nextStatus === ShopVerificationStatus.REJECTED
        ? (input.rejectionReason?.trim() || 'Documents could not be verified')
        : null;
    const now = new Date();

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.userVerification.update({
        where: { id: latest.id },
        data: {
          status: nextStatus,
          rejectionReason,
          reviewedById: adminId,
          reviewedAt: now,
        },
      });
      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: {
          verificationStatus: nextStatus,
          isVerified,
          verificationRejectionReason: rejectionReason,
        },
      });
      if (isVerified) {
        const shop = await tx.shop.findUnique({ where: { ownerId: userId } });
        if (shop) {
          await tx.shop.update({
            where: { id: shop.id },
            data: {
              verificationStatus: ShopVerificationStatus.VERIFIED,
              isVerified: true,
              verificationRejectionReason: null,
            },
          });
        }
        const pendingRef = await tx.referral.findFirst({
          where: { referredUserId: userId, status: 'PENDING' },
        });
        if (pendingRef) {
          const config = await getMonetizationConfig(this.prisma);
          await tx.referral.update({
            where: { id: pendingRef.id },
            data: { status: 'REWARDED', rewardGrantedAt: now },
          });
          await tx.user.update({
            where: { id: pendingRef.inviterId },
            data: { freeAdsBonus: { increment: config.referralBonusAds } },
          });
        }
      }
      if (typeof tx.adminLog?.create === 'function') {
        await tx.adminLog.create({
          data: {
            adminId,
            action: 'USER_VERIFICATION_REVIEWED',
            targetType: 'USER',
            targetId: userId,
            metadata: {
              status: nextStatus,
              rejectionReason,
            } as Prisma.InputJsonValue,
          },
        });
      }
      return updatedUser;
    });

    await this.notifications.createAndDispatch({
      userId,
      type: NotificationType.ACCOUNT,
      title: isVerified
        ? 'Identity Verified'
        : 'Identity Verification Rejected',
      body: isVerified
        ? 'Congratulations! Your profile is now verified with the blue verification tick.'
        : `Your identity verification was rejected. Reason: ${rejectionReason}`,
      data: { userId, verificationStatus: nextStatus },
    });

    return updated;
  }
}
