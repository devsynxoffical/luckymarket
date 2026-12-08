import { ListingStatus, Prisma, PrismaClient } from '@prisma/client';
import { AppError } from '../../middleware/error_handler';
import { isBlockedBetween } from '../reports/report.service';
import { ListConversationsQuery } from './conversation.validation';

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const conversationInclude = {
  listing: {
    select: {
      id: true,
      title: true,
      price: true,
      status: true,
      images: {
        orderBy: { sortOrder: 'asc' as const },
        take: 1,
        select: { url: true },
      },
    },
  },
  buyer: {
    select: { id: true, name: true, avatarUrl: true, isVerified: true },
  },
  seller: {
    select: { id: true, name: true, avatarUrl: true, isVerified: true },
  },
  messages: {
    orderBy: { createdAt: 'desc' as const },
    take: 1,
    select: {
      id: true,
      senderId: true,
      body: true,
      isRead: true,
      readAt: true,
      createdAt: true,
    },
  },
} as const;

type ConversationWithRelations = Prisma.ConversationGetPayload<{
  include: typeof conversationInclude;
}>;

export class ConversationService {
  constructor(private readonly prisma: PrismaClient) {}

  private formatConversation(
    conv: ConversationWithRelations,
    viewerId: string,
    unreadCount: number,
    isBlocked = false,
  ) {
    const peer = conv.buyerId === viewerId ? conv.seller : conv.buyer;
    const latestMessage = conv.messages[0] ?? null;

    return {
      id: conv.id,
      listingId: conv.listingId,
      buyerId: conv.buyerId,
      sellerId: conv.sellerId,
      peer,
      listing: {
        id: conv.listing.id,
        title: conv.listing.title,
        price: Number(conv.listing.price),
        status: conv.listing.status,
        primaryImage: conv.listing.images[0]?.url ?? null,
      },
      latestMessage: latestMessage
        ? {
            id: latestMessage.id,
            senderId: latestMessage.senderId,
            body: latestMessage.body,
            isRead: latestMessage.isRead,
            readAt: latestMessage.readAt
              ? latestMessage.readAt.toISOString()
              : null,
            createdAt: latestMessage.createdAt.toISOString(),
          }
        : null,
      unreadCount,
      isBlocked,
      lastMessageAt: conv.lastMessageAt
        ? conv.lastMessageAt.toISOString()
        : null,
      createdAt: conv.createdAt.toISOString(),
      updatedAt: conv.updatedAt.toISOString(),
    };
  }

  async createOrGetConversation(buyerId: string, listingId: string) {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      select: {
        id: true,
        sellerId: true,
        status: true,
        deletedAt: true,
      },
    });

    if (
      !listing ||
      listing.deletedAt !== null ||
      listing.status !== ListingStatus.APPROVED
    ) {
      throw new AppError(404, 'Listing not found or unavailable for chat');
    }

    if (listing.sellerId === buyerId) {
      throw new AppError(400, 'You cannot start a conversation on your own listing');
    }

    const blocked = await isBlockedBetween(this.prisma, buyerId, listing.sellerId);
    if (blocked) {
      throw new AppError(403, 'Cannot initiate conversation with a blocked user');
    }

    const existing = await this.prisma.conversation.findUnique({
      where: {
        listingId_buyerId_sellerId: {
          listingId: listing.id,
          buyerId,
          sellerId: listing.sellerId,
        },
      },
      include: conversationInclude,
    });

    if (existing) {
      const unreadCount = await this.prisma.message.count({
        where: {
          conversationId: existing.id,
          senderId: { not: buyerId },
          isRead: false,
        },
      });
      return {
        conversation: this.formatConversation(existing, buyerId, unreadCount, false),
        isNew: false,
      };
    }

    const created = await this.prisma.conversation.create({
      data: {
        listingId: listing.id,
        buyerId,
        sellerId: listing.sellerId,
      },
      include: conversationInclude,
    });

    return {
      conversation: this.formatConversation(created, buyerId, 0, false),
      isNew: true,
    };
  }

  async listMyConversations(userId: string, query: ListConversationsQuery) {
    const blocks = await this.prisma.userBlock.findMany({
      where: {
        OR: [{ blockerId: userId }, { blockedId: userId }],
      },
      select: { blockerId: true, blockedId: true },
    });

    const blockedPeerIds = blocks.map((b) =>
      b.blockerId === userId ? b.blockedId : b.blockerId,
    );

    const where: Prisma.ConversationWhereInput = {
      OR: [{ buyerId: userId }, { sellerId: userId }],
      ...(blockedPeerIds.length > 0
        ? {
            AND: [
              { buyerId: { notIn: blockedPeerIds } },
              { sellerId: { notIn: blockedPeerIds } },
            ],
          }
        : {}),
    };

    const skip = (query.page - 1) * query.limit;
    const [conversations, total] = await Promise.all([
      this.prisma.conversation.findMany({
        where,
        orderBy: [{ lastMessageAt: 'desc' }, { updatedAt: 'desc' }],
        skip,
        take: query.limit,
        include: conversationInclude,
      }),
      this.prisma.conversation.count({ where }),
    ]);

    const items = await Promise.all(
      conversations.map(async (conv) => {
        const unreadCount = await this.prisma.message.count({
          where: {
            conversationId: conv.id,
            senderId: { not: userId },
            isRead: false,
          },
        });
        return this.formatConversation(conv, userId, unreadCount, false);
      }),
    );

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async getConversationById(conversationId: string, actorUserId: string) {
    if (!uuidRegex.test(conversationId)) {
      throw new AppError(400, 'Invalid conversation ID');
    }

    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: conversationInclude,
    });

    if (!conv) {
      throw new AppError(404, 'Conversation not found');
    }

    if (conv.buyerId !== actorUserId && conv.sellerId !== actorUserId) {
      throw new AppError(
        403,
        'Forbidden: you are not a participant in this conversation',
      );
    }

    const peerId = conv.buyerId === actorUserId ? conv.sellerId : conv.buyerId;
    const [unreadCount, isBlocked] = await Promise.all([
      this.prisma.message.count({
        where: {
          conversationId: conv.id,
          senderId: { not: actorUserId },
          isRead: false,
        },
      }),
      isBlockedBetween(this.prisma, actorUserId, peerId),
    ]);

    return this.formatConversation(conv, actorUserId, unreadCount, isBlocked);
  }

  async markConversationRead(conversationId: string, actorUserId: string) {
    if (!uuidRegex.test(conversationId)) {
      throw new AppError(400, 'Invalid conversation ID');
    }

    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { id: true, buyerId: true, sellerId: true },
    });

    if (!conv) {
      throw new AppError(404, 'Conversation not found');
    }

    if (conv.buyerId !== actorUserId && conv.sellerId !== actorUserId) {
      throw new AppError(
        403,
        'Forbidden: you are not a participant in this conversation',
      );
    }

    const readAt = new Date();
    const res = await this.prisma.message.updateMany({
      where: {
        conversationId,
        senderId: { not: actorUserId },
        isRead: false,
      },
      data: {
        isRead: true,
        readAt,
      },
    });

    return {
      conversationId,
      readByUserId: actorUserId,
      updatedCount: res.count,
      readAt: readAt.toISOString(),
      peerId: conv.buyerId === actorUserId ? conv.sellerId : conv.buyerId,
    };
  }
}
