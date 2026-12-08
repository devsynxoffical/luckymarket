import { PrismaClient } from '@prisma/client';
import { AppError } from '../../middleware/error_handler';
import { NotificationService } from '../notifications/notification.service';
import { isBlockedBetween } from '../reports/report.service';
import { ListMessagesQuery, SendMessageInput } from './message.validation';

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface MessageDto {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
  clientMessageId?: string;
}

export class MessageService {
  private readonly dedupCache = new Map<
    string,
    { message: MessageDto; expiresAt: number }
  >();

  constructor(
    private readonly prisma: PrismaClient,
    private readonly notifications?: NotificationService,
  ) {}

  private pruneDedupCache(): void {
    const now = Date.now();
    if (this.dedupCache.size <= 500) return;
    for (const [key, entry] of this.dedupCache.entries()) {
      if (entry.expiresAt <= now) {
        this.dedupCache.delete(key);
      }
    }
  }

  private async verifyConversationAccess(
    conversationId: string,
    actorUserId: string,
  ) {
    if (!uuidRegex.test(conversationId)) {
      throw new AppError(400, 'Invalid conversation ID');
    }

    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        listing: { select: { id: true, title: true } },
        buyer: { select: { id: true, name: true } },
        seller: { select: { id: true, name: true } },
      },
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

    return conv;
  }

  async listMessages(
    conversationId: string,
    actorUserId: string,
    query: ListMessagesQuery,
  ) {
    await this.verifyConversationAccess(conversationId, actorUserId);

    const skip = (query.page - 1) * query.limit;
    const [rows, total] = await Promise.all([
      this.prisma.message.findMany({
        where: { conversationId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
      }),
      this.prisma.message.count({ where: { conversationId } }),
    ]);

    return {
      items: rows.map((m) => ({
        id: m.id,
        conversationId: m.conversationId,
        senderId: m.senderId,
        body: m.body,
        isRead: m.isRead,
        readAt: m.readAt ? m.readAt.toISOString() : null,
        createdAt: m.createdAt.toISOString(),
      })),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async sendMessage(
    conversationId: string,
    senderId: string,
    input: SendMessageInput,
  ): Promise<{
    message: MessageDto;
    recipientId: string;
    duplicate: boolean;
  }> {
    const conv = await this.verifyConversationAccess(conversationId, senderId);
    const recipientId =
      conv.buyerId === senderId ? conv.sellerId : conv.buyerId;

    const blocked = await isBlockedBetween(
      this.prisma,
      conv.buyerId,
      conv.sellerId,
    );
    if (blocked) {
      throw new AppError(
        403,
        'Cannot exchange messages in a blocked conversation',
      );
    }

    if (input.clientMessageId) {
      this.pruneDedupCache();
      const dedupKey = `${conversationId}:${senderId}:${input.clientMessageId}`;
      const cached = this.dedupCache.get(dedupKey);
      if (cached && cached.expiresAt > Date.now()) {
        return {
          message: cached.message,
          recipientId,
          duplicate: true,
        };
      }
    }

    const now = new Date();
    const created = await this.prisma.$transaction(async (tx) => {
      const msg = await tx.message.create({
        data: {
          conversationId,
          senderId,
          body: input.body,
        },
      });

      await tx.conversation.update({
        where: { id: conversationId },
        data: { lastMessageAt: now },
      });

      return msg;
    });

    const dto: MessageDto = {
      id: created.id,
      conversationId: created.conversationId,
      senderId: created.senderId,
      body: created.body,
      isRead: created.isRead,
      readAt: created.readAt ? created.readAt.toISOString() : null,
      createdAt: created.createdAt.toISOString(),
      ...(input.clientMessageId
        ? { clientMessageId: input.clientMessageId }
        : {}),
    };

    if (input.clientMessageId) {
      const dedupKey = `${conversationId}:${senderId}:${input.clientMessageId}`;
      this.dedupCache.set(dedupKey, {
        message: dto,
        expiresAt: Date.now() + 5 * 60 * 1000,
      });
    }

    if (this.notifications) {
      const senderName =
        conv.buyerId === senderId ? conv.buyer.name : conv.seller.name;
      try {
        await this.notifications.notifyNewMessage({
          recipientUserId: recipientId,
          senderUserId: senderId,
          senderName,
          conversationId,
          listingId: conv.listing.id,
          listingTitle: conv.listing.title,
          messagePreview: dto.body,
        });
      } catch {
        // Message persistence succeeds even if FCM delivery fails.
      }
    }

    return {
      message: dto,
      recipientId,
      duplicate: false,
    };
  }
}
