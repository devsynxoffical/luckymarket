import {
  ListingStatus,
  ListingVisibility,
  Prisma,
  PrismaClient,
  ShopApprovalStatus,
} from '@prisma/client';
import { AppError } from '../../middleware/error_handler';
import {
  AdminReviewShopInput,
  CreateShopInput,
  CreateShopProductInput,
  SearchShopsQuery,
  UpdateShopInput,
  UpdateShopProductInput,
} from './shop.validation';

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class ShopService {
  constructor(private readonly prisma: PrismaClient) {}

  async listPublicShops(query: SearchShopsQuery) {
    const q = query.q?.trim();
    const category = query.category?.trim();
    const city = query.city?.trim();

    const shops = await this.prisma.shop.findMany({
      where: {
        approvalStatus: ShopApprovalStatus.APPROVED,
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
              approvalStatus: ShopApprovalStatus.APPROVED,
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

  async createShop(ownerId: string, input: CreateShopInput) {
    const existing = await this.prisma.shop.findUnique({ where: { ownerId } });
    if (existing) {
      throw new AppError(409, 'User already owns a shop');
    }
    return this.prisma.shop.create({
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
        approvalStatus: ShopApprovalStatus.PENDING,
        isVerified: false,
      },
    });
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
    if (
      shop.approvalStatus !== ShopApprovalStatus.APPROVED &&
      shop.ownerId !== viewerUserId
    ) {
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

  async reviewShop(shopId: string, input: AdminReviewShopInput) {
    if (!uuidRegex.test(shopId)) throw new AppError(400, 'Invalid shop ID');
    const shop = await this.prisma.shop.findUnique({ where: { id: shopId } });
    if (!shop) throw new AppError(404, 'Shop not found');

    return this.prisma.shop.update({
      where: { id: shopId },
      data: {
        approvalStatus: input.approvalStatus,
        isVerified:
          input.approvalStatus === ShopApprovalStatus.APPROVED
            ? input.isVerified
            : false,
      },
    });
  }
}
