import { PrismaClient } from '@prisma/client';
import { AppError } from '../../middleware/error_handler';
import { CreateBannerInput, UpdateBannerInput } from './banner.validation';

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class BannerService {
  constructor(private readonly prisma: PrismaClient) {}

  async listActiveBanners() {
    const now = new Date();
    return this.prisma.promotionalBanner.findMany({
      where: {
        isActive: true,
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
        ],
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async listAllBanners() {
    return this.prisma.promotionalBanner.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async createBanner(input: CreateBannerInput) {
    return this.prisma.promotionalBanner.create({
      data: {
        title: input.title,
        subtitle: input.subtitle ?? null,
        badgeText: input.badgeText ?? null,
        imageUrl: input.imageUrl,
        imagePublicId: input.imagePublicId ?? null,
        actionType: input.actionType,
        actionTarget: input.actionTarget ?? null,
        backgroundColor: input.backgroundColor,
        sortOrder: input.sortOrder,
        isActive: input.isActive,
        startsAt: input.startsAt ? new Date(input.startsAt) : null,
        endsAt: input.endsAt ? new Date(input.endsAt) : null,
      },
    });
  }

  async updateBanner(id: string, input: UpdateBannerInput) {
    if (!uuidRegex.test(id)) throw new AppError(400, 'Invalid banner ID');
    const existing = await this.prisma.promotionalBanner.findUnique({
      where: { id },
    });
    if (!existing) throw new AppError(404, 'Banner not found');

    return this.prisma.promotionalBanner.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.subtitle !== undefined ? { subtitle: input.subtitle } : {}),
        ...(input.badgeText !== undefined ? { badgeText: input.badgeText } : {}),
        ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
        ...(input.imagePublicId !== undefined
          ? { imagePublicId: input.imagePublicId }
          : {}),
        ...(input.actionType !== undefined ? { actionType: input.actionType } : {}),
        ...(input.actionTarget !== undefined
          ? { actionTarget: input.actionTarget }
          : {}),
        ...(input.backgroundColor !== undefined
          ? { backgroundColor: input.backgroundColor }
          : {}),
        ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.startsAt !== undefined
          ? { startsAt: input.startsAt ? new Date(input.startsAt) : null }
          : {}),
        ...(input.endsAt !== undefined
          ? { endsAt: input.endsAt ? new Date(input.endsAt) : null }
          : {}),
      },
    });
  }

  async deleteBanner(id: string) {
    if (!uuidRegex.test(id)) throw new AppError(400, 'Invalid banner ID');
    const existing = await this.prisma.promotionalBanner.findUnique({
      where: { id },
    });
    if (!existing) throw new AppError(404, 'Banner not found');

    await this.prisma.promotionalBanner.delete({ where: { id } });
    return { deleted: true };
  }
}
