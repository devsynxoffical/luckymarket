import { ListingStatus, PrismaClient } from '@prisma/client';
import { AppError } from '../../middleware/error_handler';

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class FavoriteService {
  constructor(private readonly prisma: PrismaClient) {}

  async listMyFavorites(userId: string) {
    const favorites = await this.prisma.favorite.findMany({
      where: {
        userId,
        listing: {
          deletedAt: null,
          status: { in: [ListingStatus.APPROVED, ListingStatus.SOLD] },
        },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        listing: {
          include: {
            category: { select: { id: true, name: true, slug: true } },
            subcategory: { select: { id: true, name: true, slug: true } },
            images: {
              orderBy: { sortOrder: 'asc' },
              select: {
                id: true,
                url: true,
                publicId: true,
                sortOrder: true,
                isMain: true,
              },
            },
            seller: {
              select: {
                id: true,
                name: true,
                avatarUrl: true,
                isVerified: true,
              },
            },
          },
        },
      },
    });

    return favorites.map((fav) => ({
      favoriteId: fav.id,
      favoritedAt: fav.createdAt.toISOString(),
      listing: {
        ...fav.listing,
        price: Number(fav.listing.price),
        isFavorited: true,
      },
    }));
  }

  async addFavorite(userId: string, listingId: string) {
    if (!uuidRegex.test(listingId)) {
      throw new AppError(400, 'Invalid listing ID');
    }

    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      select: { id: true, status: true, deletedAt: true },
    });

    if (
      !listing ||
      listing.deletedAt !== null ||
      (listing.status !== ListingStatus.APPROVED &&
        listing.status !== ListingStatus.SOLD)
    ) {
      throw new AppError(404, 'Listing not found or unavailable');
    }

    const existing = await this.prisma.favorite.findUnique({
      where: {
        userId_listingId: {
          userId,
          listingId,
        },
      },
      select: { id: true },
    });

    if (existing) {
      return { isFavorited: true, alreadyFavorited: true };
    }

    await this.prisma.favorite.create({
      data: {
        userId,
        listingId,
      },
    });

    return { isFavorited: true, alreadyFavorited: false };
  }

  async removeFavorite(userId: string, listingId: string) {
    if (!uuidRegex.test(listingId)) {
      throw new AppError(400, 'Invalid listing ID');
    }

    await this.prisma.favorite.deleteMany({
      where: { userId, listingId },
    });

    return { isFavorited: false };
  }

  async toggleFavorite(userId: string, listingId: string) {
    if (!uuidRegex.test(listingId)) {
      throw new AppError(400, 'Invalid listing ID');
    }

    const existing = await this.prisma.favorite.findUnique({
      where: {
        userId_listingId: {
          userId,
          listingId,
        },
      },
      select: { id: true },
    });

    if (existing) {
      await this.prisma.favorite.delete({
        where: { id: existing.id },
      });
      return { isFavorited: false };
    }

    const added = await this.addFavorite(userId, listingId);
    return { isFavorited: added.isFavorited };
  }
}
