import {
  ListingCondition,
  ListingStatus,
  ListingVisibility,
  NotificationType,
  Prisma,
  PrismaClient,
  RoleName,
} from '@prisma/client';
import { AppError } from '../../middleware/error_handler';
import {
  getMonetizationConfig,
  hasPaidActiveShopSubscription,
} from '../../utils/payment_receipt';
import {
  CreateListingInput,
  MyListingsQuery,
  SearchListingsQuery,
  UpdateListingInput,
} from './listing.validation';

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const listingInclude = {
  seller: {
    select: {
      id: true,
      name: true,
      avatarUrl: true,
      isVerified: true,
      createdAt: true,
    },
  },
  category: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },
  subcategory: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },
  images: {
    orderBy: { sortOrder: 'asc' as const },
    select: {
      id: true,
      url: true,
      publicId: true,
      sortOrder: true,
      isMain: true,
    },
  },
  attributes: {
    select: {
      attributeKey: true,
      attributeValue: true,
    },
  },
} as const;

type ListingWithRelations = Prisma.ListingGetPayload<{
  include: typeof listingInclude;
}>;

export interface ListingDto {
  id: string;
  sellerId: string;
  categoryId: string;
  subcategoryId: string | null;
  locationId: string | null;
  title: string;
  description: string;
  price: number;
  condition: ListingCondition;
  status: ListingStatus;
  visibility: ListingVisibility;
  shopId: string | null;
  brand: string | null;
  isFeatured: boolean;
  isNegotiable: boolean;
  province: string;
  district: string;
  area: string;
  contactPhone: string | null;
  whatsappPhone: string | null;
  sameAsContactWhatsapp: boolean;
  latitude: number | null;
  longitude: number | null;
  listingLanguage: string;
  titleUr: string | null;
  descriptionUr: string | null;
  videoUrl: string | null;
  videoDurationSeconds: number | null;
  announcementColor: number | null;
  viewsCount: number;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  seller: {
    id: string;
    name: string;
    avatarUrl: string | null;
    isVerified: boolean;
    memberSince: string;
  };
  category: { id: string; name: string; slug: string };
  subcategory: { id: string; name: string; slug: string } | null;
  images: Array<{
    id: string;
    url: string;
    publicId: string;
    sortOrder: number;
    isMain: boolean;
  }>;
  attributes: Array<{ key: string; value: string }>;
  isFavorited: boolean;
}

function toListingDto(
  listing: ListingWithRelations,
  favoritedIds?: Set<string>,
): ListingDto {
  return {
    id: listing.id,
    sellerId: listing.sellerId,
    categoryId: listing.categoryId,
    subcategoryId: listing.subcategoryId,
    locationId: listing.locationId,
    title: listing.title,
    description: listing.description,
    price: Number(listing.price),
    condition: listing.condition,
    status: listing.status,
    visibility: listing.visibility,
    shopId: listing.shopId,
    brand: listing.brand,
    isFeatured: listing.isFeatured,
    isNegotiable: listing.isNegotiable,
    province: listing.province,
    district: listing.district,
    area: listing.area,
    contactPhone: listing.contactPhone,
    whatsappPhone: listing.whatsappPhone,
    sameAsContactWhatsapp: listing.sameAsContactWhatsapp,
    latitude: listing.latitude !== null ? Number(listing.latitude) : null,
    longitude: listing.longitude !== null ? Number(listing.longitude) : null,
    listingLanguage: listing.listingLanguage,
    titleUr: listing.titleUr,
    descriptionUr: listing.descriptionUr,
    videoUrl: listing.videoUrl,
    videoDurationSeconds: listing.videoDurationSeconds,
    announcementColor: listing.announcementColor,
    viewsCount: listing.viewsCount,
    expiresAt: listing.expiresAt ? listing.expiresAt.toISOString() : null,
    createdAt: listing.createdAt.toISOString(),
    updatedAt: listing.updatedAt.toISOString(),
    seller: {
      id: listing.seller.id,
      name: listing.seller.name,
      avatarUrl: listing.seller.avatarUrl,
      isVerified: listing.seller.isVerified,
      memberSince: listing.seller.createdAt.toISOString(),
    },
    category: listing.category,
    subcategory: listing.subcategory,
    images: listing.images,
    attributes: listing.attributes.map((attr) => ({
      key: attr.attributeKey,
      value: attr.attributeValue,
    })),
    isFavorited: favoritedIds ? favoritedIds.has(listing.id) : false,
  };
}

function isWildcardFilter(value: string | undefined, wildcards: string[]): boolean {
  if (!value) return true;
  return wildcards.includes(value.trim().toLowerCase());
}

export class ListingService {
  constructor(private readonly prisma: PrismaClient) {}

  private async getModerationConfig(): Promise<{
    autoApprove: boolean;
    defaultExpiryDays: number;
  }> {
    const setting = await this.prisma.appSetting.findUnique({
      where: { key: 'listing_moderation' },
      select: { value: true },
    });

    const raw =
      setting && typeof setting.value === 'object' && setting.value !== null
        ? (setting.value as Record<string, unknown>)
        : {};

    return {
      autoApprove: raw.autoApprove === true,
      defaultExpiryDays:
        typeof raw.defaultExpiryDays === 'number' && raw.defaultExpiryDays > 0
          ? raw.defaultExpiryDays
          : 30,
    };
  }

  private async validateCategoryRefs(
    categoryId: string,
    subcategoryId: string | null | undefined,
  ): Promise<void> {
    const category = await this.prisma.category.findFirst({
      where: { id: categoryId, isActive: true },
      select: { id: true },
    });
    if (!category) {
      throw new AppError(404, 'Selected category does not exist or is inactive');
    }

    if (subcategoryId) {
      const sub = await this.prisma.category.findFirst({
        where: { id: subcategoryId, isActive: true },
        select: { id: true, parentId: true },
      });
      if (!sub) {
        throw new AppError(
          404,
          'Selected subcategory does not exist or is inactive',
        );
      }
      if (sub.parentId !== categoryId) {
        throw new AppError(
          400,
          'Subcategory does not belong to the selected category',
        );
      }
    }
  }

  async getUserAdQuota(userId: string) {
    const [user, shop, paymentConfig, monetization] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { freeAdsUsed: true, freeAdsBonus: true },
      }),
      this.prisma.shop.findUnique({
        where: { ownerId: userId },
      }),
      this.prisma.appSetting.findUnique({
        where: { key: 'payment_config' },
        select: { value: true },
      }),
      getMonetizationConfig(this.prisma),
    ]);

    if (!user) {
      throw new AppError(404, 'User not found');
    }

    const hasActiveShop = shop ? hasPaidActiveShopSubscription(shop) : false;
    const rawConfig =
      paymentConfig &&
      typeof paymentConfig.value === 'object' &&
      paymentConfig.value !== null
        ? (paymentConfig.value as Record<string, unknown>)
        : {};
    const adminWhatsapp =
      typeof rawConfig.adminWhatsapp === 'string' &&
      rawConfig.adminWhatsapp.trim().length > 0
        ? rawConfig.adminWhatsapp.trim()
        : '+92 345 2652908';

    const bonusAds = typeof user.freeAdsBonus === 'number' ? user.freeAdsBonus : 0;
    const effectiveFreeLimit = monetization.freeAdsQuota + bonusAds;

    return {
      freeAdsLimit: effectiveFreeLimit,
      baseFreeAdsLimit: monetization.freeAdsQuota,
      freeAdsBonus: bonusAds,
      freeAdsUsed: user.freeAdsUsed,
      remainingFreeAds: hasActiveShop
        ? null
        : Math.max(0, effectiveFreeLimit - user.freeAdsUsed),
      hasActiveShopSubscription: hasActiveShop,
      unlimitedAds: hasActiveShop,
      paidAdFeePkr: monetization.paidAdFeePkr,
      adminWhatsapp,
      requiresPaymentForNextAd:
        !hasActiveShop && user.freeAdsUsed >= effectiveFreeLimit,
    };
  }

  async createListing(sellerId: string, input: CreateListingInput) {
    await this.validateCategoryRefs(input.categoryId, input.subcategoryId);

    if (input.locationId) {
      const location = await this.prisma.location.findFirst({
        where: { id: input.locationId, isActive: true },
        select: { id: true },
      });
      if (!location) {
        throw new AppError(404, 'Selected location not found');
      }
    }

    const [moderation, quota] = await Promise.all([
      this.getModerationConfig(),
      this.getUserAdQuota(sellerId),
    ]);
    const expiresAt = new Date(
      Date.now() + moderation.defaultExpiryDays * 24 * 60 * 60 * 1000,
    );

    const paymentRequired = quota.requiresPaymentForNextAd;
    const initialStatus = paymentRequired
      ? ListingStatus.PENDING_PAYMENT
      : moderation.autoApprove
        ? ListingStatus.APPROVED
        : ListingStatus.PENDING;

    const created = await this.prisma.$transaction(async (tx) => {
      const listing = await tx.listing.create({
        data: {
          sellerId,
          categoryId: input.categoryId,
          subcategoryId: input.subcategoryId ?? null,
          locationId: input.locationId ?? null,
          title: input.title,
          description: input.description,
          price: new Prisma.Decimal(input.price),
          condition: input.condition,
          status: initialStatus,
        isNegotiable: input.isNegotiable,
        province: input.province,
        district: input.district,
        area: input.area,
        contactPhone: input.contactPhone ?? null,
        whatsappPhone: input.sameAsContactWhatsapp
          ? (input.contactPhone ?? null)
          : (input.whatsappPhone ?? null),
        sameAsContactWhatsapp: input.sameAsContactWhatsapp ?? true,
        chatOnly: input.chatOnly ?? false,
        hidePhone: input.hidePhone ?? false,
        latitude:
          input.latitude !== undefined && input.latitude !== null
            ? new Prisma.Decimal(input.latitude)
            : null,
        longitude:
          input.longitude !== undefined && input.longitude !== null
            ? new Prisma.Decimal(input.longitude)
            : null,
        listingLanguage: input.listingLanguage ?? 'en',
        titleUr: input.titleUr ?? null,
        descriptionUr: input.descriptionUr ?? null,
        videoDurationSeconds: input.videoDurationSeconds ?? null,
        announcementColor: input.announcementColor ?? null,
        expiresAt,
        ...(input.attributes && input.attributes.length > 0
          ? {
              attributes: {
                create: input.attributes.map((attr) => ({
                  attributeKey: attr.key,
                  attributeValue: attr.value,
                })),
              },
            }
          : {}),
      },
      include: listingInclude,
      });

      if (
        !quota.hasActiveShopSubscription &&
        initialStatus === ListingStatus.APPROVED
      ) {
        await tx.user.update({
          where: { id: sellerId },
          data: { freeAdsUsed: { increment: 1 } },
        });
      }

      if (paymentRequired) {
        const refId = `LM-AD-${listing.id.slice(0, 8).toUpperCase()}`;
        await tx.notification.create({
          data: {
            userId: sellerId,
            type: NotificationType.PAYMENT_REQUIRED,
            title: 'Payment Required for Advertisement',
            body: `Free ad quota used (${quota.freeAdsUsed}/${quota.freeAdsLimit}). Pay Rs. ${quota.paidAdFeePkr} and submit receipt for ad reference ${refId}.`,
            data: {
              listingId: listing.id,
              adReferenceId: refId,
              feePkr: quota.paidAdFeePkr,
            },
          },
        });
      }

      return listing;
    });

    const dto = toListingDto(created);
    return {
      ...dto,
      paymentRequired,
      feePkr: paymentRequired ? quota.paidAdFeePkr : 0,
      adReferenceId: paymentRequired
        ? `LM-AD-${created.id.slice(0, 8).toUpperCase()}`
        : null,
      adminWhatsapp: quota.adminWhatsapp,
    };
  }

  async searchPublicListings(
    query: SearchListingsQuery,
    viewerUserId?: string,
  ) {
    if (
      query.minPrice !== undefined &&
      query.maxPrice !== undefined &&
      query.minPrice > query.maxPrice
    ) {
      throw new AppError(400, 'minPrice cannot be greater than maxPrice');
    }

    let blockedSellerIds: string[] = [];
    let favoritedIds: Set<string> | undefined;

    if (viewerUserId) {
      const [blocks, favs] = await Promise.all([
        this.prisma.userBlock.findMany({
          where: { blockerId: viewerUserId },
          select: { blockedId: true },
        }),
        this.prisma.favorite.findMany({
          where: { userId: viewerUserId },
          select: { listingId: true },
        }),
      ]);
      blockedSellerIds = blocks.map((b) => b.blockedId);
      favoritedIds = new Set(favs.map((f) => f.listingId));
    }

    const terms = query.q
      ? query.q
          .trim()
          .split(/\s+/)
          .filter((t) => t.length > 0)
      : [];

    const now = new Date();
    const andConditions: Prisma.ListingWhereInput[] = [];
    if (!query.showSold) {
      andConditions.push({
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      });
    }
    if (terms.length > 0) {
      for (const term of terms) {
        andConditions.push({
          OR: [
            { title: { contains: term, mode: 'insensitive' } },
            { description: { contains: term, mode: 'insensitive' } },
            { province: { contains: term, mode: 'insensitive' } },
            { district: { contains: term, mode: 'insensitive' } },
            { area: { contains: term, mode: 'insensitive' } },
          ],
        });
      }
    }

    const where: Prisma.ListingWhereInput = {
      deletedAt: null,
      visibility: ListingVisibility.MARKETPLACE,
      status: query.showSold ? ListingStatus.SOLD : ListingStatus.APPROVED,
      ...(blockedSellerIds.length > 0
        ? { sellerId: { notIn: blockedSellerIds } }
        : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.categorySlug
        ? { category: { slug: query.categorySlug } }
        : {}),
      ...(query.subcategoryId ? { subcategoryId: query.subcategoryId } : {}),
      ...(!isWildcardFilter(query.province, ['all', 'all pakistan'])
        ? { province: { equals: query.province, mode: 'insensitive' } }
        : {}),
      ...(!isWildcardFilter(query.district, ['all', 'all districts'])
        ? { district: { equals: query.district, mode: 'insensitive' } }
        : {}),
      ...(!isWildcardFilter(query.area, ['all', 'all areas'])
        ? { area: { equals: query.area, mode: 'insensitive' } }
        : {}),
      ...(query.condition ? { condition: query.condition } : {}),
      ...(query.featured !== undefined ? { isFeatured: query.featured } : {}),
      ...(query.minPrice !== undefined || query.maxPrice !== undefined
        ? {
            price: {
              ...(query.minPrice !== undefined
                ? { gte: new Prisma.Decimal(query.minPrice) }
                : {}),
              ...(query.maxPrice !== undefined
                ? { lte: new Prisma.Decimal(query.maxPrice) }
                : {}),
            },
          }
        : {}),
      ...(andConditions.length > 0 ? { AND: andConditions } : {}),
    };

    const orderBy: Prisma.ListingOrderByWithRelationInput[] =
      query.sort === 'price_asc'
        ? [{ price: 'asc' }, { createdAt: 'desc' }]
        : query.sort === 'price_desc'
          ? [{ price: 'desc' }, { createdAt: 'desc' }]
          : query.sort === 'featured'
            ? [{ isFeatured: 'desc' }, { createdAt: 'desc' }]
            : [{ createdAt: 'desc' }];

    const skip = (query.page - 1) * query.limit;

    const [items, total] = await Promise.all([
      this.prisma.listing.findMany({
        where,
        orderBy,
        skip,
        take: query.limit,
        include: listingInclude,
      }),
      this.prisma.listing.count({ where }),
    ]);

    return {
      items: items.map((item) => toListingDto(item, favoritedIds)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async getMyListings(sellerId: string, query: MyListingsQuery) {
    const where: Prisma.ListingWhereInput = {
      sellerId,
      deletedAt: null,
      visibility: ListingVisibility.MARKETPLACE,
      ...(query.status ? { status: query.status } : {}),
    };

    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      this.prisma.listing.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
        include: listingInclude,
      }),
      this.prisma.listing.count({ where }),
    ]);

    return {
      items: items.map((item) => toListingDto(item)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async getListingById(
    listingId: string,
    viewerUserId?: string,
    viewerRoles: RoleName[] = [],
  ) {
    if (!uuidRegex.test(listingId)) {
      throw new AppError(400, 'Invalid listing ID');
    }

    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      include: listingInclude,
    });

    if (!listing || listing.deletedAt !== null) {
      throw new AppError(404, 'Listing not found');
    }

    const isOwner = viewerUserId === listing.sellerId;
    const isStaff = viewerRoles.some((r) =>
      ([RoleName.ADMIN, RoleName.SUPER_ADMIN, RoleName.MODERATOR] as RoleName[]).includes(
        r,
      ),
    );
    const isPubliclyVisible =
      listing.status === ListingStatus.APPROVED ||
      listing.status === ListingStatus.SOLD;

    if (!isPubliclyVisible && !isOwner && !isStaff) {
      throw new AppError(404, 'Listing not found');
    }

    let isFavorited = false;
    if (viewerUserId) {
      const fav = await this.prisma.favorite.findUnique({
        where: {
          userId_listingId: {
            userId: viewerUserId,
            listingId: listing.id,
          },
        },
        select: { id: true },
      });
      isFavorited = Boolean(fav);
    }

    if (!isOwner && isPubliclyVisible) {
      await this.prisma.listing.update({
        where: { id: listing.id },
        data: { viewsCount: { increment: 1 } },
      });
      listing.viewsCount += 1;
    }

    return toListingDto(
      listing,
      isFavorited ? new Set([listing.id]) : undefined,
    );
  }

  private async getOwnedListingOrThrow(listingId: string, actorUserId: string) {
    if (!uuidRegex.test(listingId)) {
      throw new AppError(400, 'Invalid listing ID');
    }

    const existing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      include: listingInclude,
    });

    if (!existing || existing.deletedAt !== null) {
      throw new AppError(404, 'Listing not found');
    }

    if (existing.sellerId !== actorUserId) {
      throw new AppError(403, 'Forbidden: you do not own this listing');
    }

    return existing;
  }

  async updateListing(
    listingId: string,
    actorUserId: string,
    input: UpdateListingInput,
  ) {
    const existing = await this.getOwnedListingOrThrow(listingId, actorUserId);

    const nextCategoryId = input.categoryId ?? existing.categoryId;
    const nextSubcategoryId =
      input.subcategoryId !== undefined
        ? input.subcategoryId
        : existing.subcategoryId;

    if (input.categoryId !== undefined || input.subcategoryId !== undefined) {
      await this.validateCategoryRefs(nextCategoryId, nextSubcategoryId);
    }

    if (input.locationId) {
      const location = await this.prisma.location.findFirst({
        where: { id: input.locationId, isActive: true },
        select: { id: true },
      });
      if (!location) {
        throw new AppError(404, 'Selected location not found');
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (input.attributes !== undefined) {
        await tx.listingAttribute.deleteMany({
          where: { listingId },
        });
        if (input.attributes.length > 0) {
          await tx.listingAttribute.createMany({
            data: input.attributes.map((attr) => ({
              listingId,
              attributeKey: attr.key,
              attributeValue: attr.value,
            })),
          });
        }
      }

      return tx.listing.update({
        where: { id: listingId },
        data: {
          ...(input.categoryId !== undefined
            ? { categoryId: input.categoryId }
            : {}),
          ...(input.subcategoryId !== undefined
            ? { subcategoryId: input.subcategoryId }
            : {}),
          ...(input.locationId !== undefined
            ? { locationId: input.locationId }
            : {}),
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.description !== undefined
            ? { description: input.description }
            : {}),
          ...(input.price !== undefined
            ? { price: new Prisma.Decimal(input.price) }
            : {}),
          ...(input.condition !== undefined
            ? { condition: input.condition }
            : {}),
          ...(input.isNegotiable !== undefined
            ? { isNegotiable: input.isNegotiable }
            : {}),
          ...(input.province !== undefined ? { province: input.province } : {}),
          ...(input.district !== undefined ? { district: input.district } : {}),
          ...(input.area !== undefined ? { area: input.area } : {}),
          ...(input.contactPhone !== undefined
            ? { contactPhone: input.contactPhone }
            : {}),
          ...(input.whatsappPhone !== undefined
            ? { whatsappPhone: input.whatsappPhone }
            : {}),
          ...(input.sameAsContactWhatsapp !== undefined
            ? { sameAsContactWhatsapp: input.sameAsContactWhatsapp }
            : {}),
          ...(input.chatOnly !== undefined ? { chatOnly: input.chatOnly } : {}),
          ...(input.hidePhone !== undefined ? { hidePhone: input.hidePhone } : {}),
          ...(input.latitude !== undefined
            ? {
                latitude:
                  input.latitude !== null
                    ? new Prisma.Decimal(input.latitude)
                    : null,
              }
            : {}),
          ...(input.longitude !== undefined
            ? {
                longitude:
                  input.longitude !== null
                    ? new Prisma.Decimal(input.longitude)
                    : null,
              }
            : {}),
          ...(input.listingLanguage !== undefined
            ? { listingLanguage: input.listingLanguage }
            : {}),
          ...(input.titleUr !== undefined ? { titleUr: input.titleUr } : {}),
          ...(input.descriptionUr !== undefined
            ? { descriptionUr: input.descriptionUr }
            : {}),
          ...(input.videoDurationSeconds !== undefined
            ? { videoDurationSeconds: input.videoDurationSeconds }
            : {}),
          ...(input.announcementColor !== undefined
            ? { announcementColor: input.announcementColor }
            : {}),
        },
        include: listingInclude,
      });
    });

    return toListingDto(updated);
  }

  async pauseListing(listingId: string, actorUserId: string) {
    const existing = await this.getOwnedListingOrThrow(listingId, actorUserId);
    if (
      existing.status !== ListingStatus.APPROVED &&
      existing.status !== ListingStatus.PENDING
    ) {
      throw new AppError(
        400,
        `Cannot pause a listing with status ${existing.status}`,
      );
    }

    const updated = await this.prisma.listing.update({
      where: { id: listingId },
      data: { status: ListingStatus.PAUSED },
      include: listingInclude,
    });
    return toListingDto(updated);
  }

  async resumeListing(listingId: string, actorUserId: string) {
    const existing = await this.getOwnedListingOrThrow(listingId, actorUserId);
    if (existing.status !== ListingStatus.PAUSED) {
      throw new AppError(
        400,
        `Only PAUSED listings can be resumed (current: ${existing.status})`,
      );
    }

    const moderation = await this.getModerationConfig();
    const updated = await this.prisma.listing.update({
      where: { id: listingId },
      data: {
        status: moderation.autoApprove
          ? ListingStatus.APPROVED
          : ListingStatus.PENDING,
      },
      include: listingInclude,
    });
    return toListingDto(updated);
  }

  async markAsSold(listingId: string, actorUserId: string) {
    const existing = await this.getOwnedListingOrThrow(listingId, actorUserId);
    if (
      existing.status !== ListingStatus.APPROVED &&
      existing.status !== ListingStatus.PAUSED
    ) {
      throw new AppError(
        400,
        `Cannot mark listing with status ${existing.status} as SOLD`,
      );
    }

    const updated = await this.prisma.listing.update({
      where: { id: listingId },
      data: { status: ListingStatus.SOLD },
      include: listingInclude,
    });
    return toListingDto(updated);
  }

  async deleteListing(listingId: string, actorUserId: string) {
    await this.getOwnedListingOrThrow(listingId, actorUserId);
    await this.prisma.listing.update({
      where: { id: listingId },
      data: {
        deletedAt: new Date(),
        status: ListingStatus.PAUSED,
      },
    });
  }
}
