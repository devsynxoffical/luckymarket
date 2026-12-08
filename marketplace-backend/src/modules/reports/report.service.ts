import { PrismaClient } from '@prisma/client';
import { AppError } from '../../middleware/error_handler';
import { ReportListingInput, ReportUserInput } from './report.validation';

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function isBlockedBetween(
  prisma: PrismaClient,
  userAId: string,
  userBId: string,
): Promise<boolean> {
  const block = await prisma.userBlock.findFirst({
    where: {
      OR: [
        { blockerId: userAId, blockedId: userBId },
        { blockerId: userBId, blockedId: userAId },
      ],
    },
    select: { id: true },
  });
  return Boolean(block);
}

export class ReportAndBlockService {
  constructor(private readonly prisma: PrismaClient) {}

  async listBlockedUsers(blockerId: string) {
    return this.prisma.userBlock.findMany({
      where: { blockerId },
      orderBy: { createdAt: 'desc' },
      include: {
        blocked: {
          select: { id: true, name: true, avatarUrl: true },
        },
      },
    });
  }

  async blockUser(blockerId: string, blockedId: string) {
    if (blockerId === blockedId) {
      throw new AppError(400, 'You cannot block yourself');
    }
    const target = await this.prisma.user.findUnique({
      where: { id: blockedId },
      select: { id: true },
    });
    if (!target) {
      throw new AppError(404, 'User not found');
    }

    const existing = await this.prisma.userBlock.findUnique({
      where: {
        blockerId_blockedId: {
          blockerId,
          blockedId,
        },
      },
    });
    if (existing) {
      return existing;
    }

    return this.prisma.userBlock.create({
      data: { blockerId, blockedId },
    });
  }

  async unblockUser(blockerId: string, blockedId: string) {
    if (!uuidRegex.test(blockedId)) {
      throw new AppError(400, 'Invalid user ID');
    }
    await this.prisma.userBlock.deleteMany({
      where: { blockerId, blockedId },
    });
    return { unblocked: true };
  }

  async reportUser(reporterId: string, input: ReportUserInput) {
    if (reporterId === input.reportedUserId) {
      throw new AppError(400, 'You cannot report yourself');
    }

    const target = await this.prisma.user.findUnique({
      where: { id: input.reportedUserId },
      select: { id: true },
    });
    if (!target) {
      throw new AppError(404, 'Reported user not found');
    }

    if (input.conversationId) {
      const conv = await this.prisma.conversation.findUnique({
        where: { id: input.conversationId },
        select: { id: true, buyerId: true, sellerId: true },
      });
      if (
        !conv ||
        (conv.buyerId !== reporterId && conv.sellerId !== reporterId)
      ) {
        throw new AppError(
          403,
          'Forbidden: you are not a participant of that conversation',
        );
      }
    }

    return this.prisma.userReport.create({
      data: {
        reporterId,
        reportedUserId: input.reportedUserId,
        conversationId: input.conversationId ?? null,
        reason: input.reason,
        details: input.details ?? null,
      },
    });
  }

  async reportListing(reporterId: string, input: ReportListingInput) {
    const listing = await this.prisma.listing.findUnique({
      where: { id: input.listingId },
      select: { id: true, deletedAt: true },
    });
    if (!listing || listing.deletedAt !== null) {
      throw new AppError(404, 'Listing not found');
    }

    return this.prisma.listingReport.create({
      data: {
        reporterId,
        listingId: input.listingId,
        reason: input.reason,
        details: input.details ?? null,
      },
    });
  }
}
