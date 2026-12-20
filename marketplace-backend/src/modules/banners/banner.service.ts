import { Prisma, PrismaClient } from '@prisma/client';
import { CloudinaryProvider } from '../../config/cloudinary';
import { AppError } from '../../middleware/error_handler';
import { CreateBannerInput, UpdateBannerInput } from './banner.validation';

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class BannerService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly cloudinary?: CloudinaryProvider,
  ) {}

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

  async createBanner(input: CreateBannerInput, adminId?: string) {
    if (
      input.startsAt &&
      input.endsAt &&
      new Date(input.startsAt).getTime() >= new Date(input.endsAt).getTime()
    ) {
      throw new AppError(400, 'Banner startsAt must be earlier than endsAt');
    }

    const created = await this.prisma.promotionalBanner.create({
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

    if (
      adminId &&
      this.prisma.adminLog &&
      typeof this.prisma.adminLog.create === 'function'
    ) {
      await this.prisma.adminLog.create({
        data: {
          adminId,
          action: 'BANNER_CREATED',
          targetType: 'BANNER',
          targetId: created.id,
          metadata: { title: created.title } as Prisma.InputJsonValue,
        },
      });
    }

    return created;
  }

  async updateBanner(id: string, input: UpdateBannerInput, adminId?: string) {
    if (!uuidRegex.test(id)) throw new AppError(400, 'Invalid banner ID');
    const existing = await this.prisma.promotionalBanner.findUnique({
      where: { id },
    });
    if (!existing) throw new AppError(404, 'Banner not found');

    const updated = await this.prisma.promotionalBanner.update({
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

    if (
      adminId &&
      this.prisma.adminLog &&
      typeof this.prisma.adminLog.create === 'function'
    ) {
      await this.prisma.adminLog.create({
        data: {
          adminId,
          action: 'BANNER_UPDATED',
          targetType: 'BANNER',
          targetId: id,
          metadata: { title: updated.title } as Prisma.InputJsonValue,
        },
      });
    }

    return updated;
  }

  async deleteBanner(id: string, adminId?: string) {
    if (!uuidRegex.test(id)) throw new AppError(400, 'Invalid banner ID');
    const existing = await this.prisma.promotionalBanner.findUnique({
      where: { id },
    });
    if (!existing) throw new AppError(404, 'Banner not found');

    await this.prisma.promotionalBanner.delete({ where: { id } });

    if (existing.imagePublicId && this.cloudinary?.isConfigured()) {
      await this.cloudinary.deleteImage(existing.imagePublicId).catch(() => {});
    }

    if (
      adminId &&
      this.prisma.adminLog &&
      typeof this.prisma.adminLog.create === 'function'
    ) {
      await this.prisma.adminLog.create({
        data: {
          adminId,
          action: 'BANNER_DELETED',
          targetType: 'BANNER',
          targetId: id,
          metadata: { title: existing.title } as Prisma.InputJsonValue,
        },
      });
    }

    return { deleted: true };
  }
}
