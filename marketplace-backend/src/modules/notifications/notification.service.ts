import { NotificationType, PrismaClient } from '@prisma/client';
import { FirebaseMessagingProvider } from '../../config/firebase';
import { AppError } from '../../middleware/error_handler';
import {
  ListNotificationsQuery,
  RegisterDeviceTokenInput,
} from './notification.validation';

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class NotificationService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly messaging?: FirebaseMessagingProvider,
  ) {}

  async createAndDispatch(params: {
    userId: string;
    type: NotificationType;
    title: string;
    body: string;
    data?: Record<string, unknown>;
  }) {
    const notification = await this.prisma.notification.create({
      data: {
        userId: params.userId,
        type: params.type,
        title: params.title,
        body: params.body,
        data: (params.data ?? {}) as any,
      },
    });

    if (this.messaging) {
      const settings =
        this.prisma.userSetting &&
        typeof this.prisma.userSetting.findUnique === 'function'
          ? await this.prisma.userSetting.findUnique({
              where: { userId: params.userId },
              select: { notificationsEnabled: true },
            })
          : null;
      if (settings && !settings.notificationsEnabled) {
        return notification;
      }

      const tokens =
        this.prisma.deviceToken &&
        typeof this.prisma.deviceToken.findMany === 'function'
          ? await this.prisma.deviceToken.findMany({
              where: { userId: params.userId },
              select: { token: true },
            })
          : [];
      if (tokens.length > 0) {
        const stringData: Record<string, string> = {};
        if (params.data) {
          for (const [k, v] of Object.entries(params.data)) {
            stringData[k] = String(v);
          }
        }
        const result = await this.messaging.sendMulticast(
          tokens.map((t) => t.token),
          {
            title: params.title,
            body: params.body,
            data: stringData,
          },
        );
        if (
          result.invalidTokens.length > 0 &&
          typeof this.prisma.deviceToken.deleteMany === 'function'
        ) {
          await this.prisma.deviceToken.deleteMany({
            where: {
              userId: params.userId,
              token: { in: result.invalidTokens },
            },
          });
        }
      }
    }

    return notification;
  }

  async registerDeviceToken(userId: string, input: RegisterDeviceTokenInput) {
    return this.prisma.deviceToken.upsert({
      where: { token: input.token },
      update: {
        userId,
        platform: input.platform,
      },
      create: {
        userId,
        token: input.token,
        platform: input.platform,
      },
    });
  }

  async removeDeviceToken(userId: string, token: string) {
    await this.prisma.deviceToken.deleteMany({
      where: { userId, token },
    });
    return { removed: true };
  }

  async listNotifications(userId: string, query: ListNotificationsQuery) {
    const skip = (query.page - 1) * query.limit;
    const [items, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
      }),
      this.prisma.notification.count({ where: { userId } }),
      this.prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    return {
      items,
      unreadCount,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async markAsRead(userId: string, notificationId: string) {
    if (!uuidRegex.test(notificationId)) {
      throw new AppError(400, 'Invalid notification ID');
    }

    const existing = await this.prisma.notification.findUnique({
      where: { id: notificationId },
      select: { id: true, userId: true, isRead: true },
    });

    if (!existing || existing.userId !== userId) {
      throw new AppError(404, 'Notification not found');
    }

    if (existing.isRead) {
      return existing;
    }

    return this.prisma.notification.update({
      where: { id: notificationId },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });
  }

  async notifyNewMessage(params: {
    recipientUserId: string;
    senderUserId: string;
    senderName: string;
    conversationId: string;
    listingId: string;
    listingTitle: string;
    messagePreview: string;
  }): Promise<{ pushedCount: number; removedTokensCount: number }> {
    if (params.recipientUserId === params.senderUserId) {
      return { pushedCount: 0, removedTokensCount: 0 };
    }

    const preview =
      params.messagePreview.length > 120
        ? `${params.messagePreview.slice(0, 117)}...`
        : params.messagePreview;

    const title = `New message from ${params.senderName}`;
    const body = `${params.listingTitle}: ${preview}`;

    await this.prisma.notification.create({
      data: {
        userId: params.recipientUserId,
        type: NotificationType.MESSAGE,
        title,
        body,
        data: {
          conversationId: params.conversationId,
          listingId: params.listingId,
          senderId: params.senderUserId,
        },
      },
    });

    const settings = await this.prisma.userSetting.findUnique({
      where: { userId: params.recipientUserId },
      select: { notificationsEnabled: true },
    });

    if (settings && !settings.notificationsEnabled) {
      return { pushedCount: 0, removedTokensCount: 0 };
    }

    const deviceTokens = await this.prisma.deviceToken.findMany({
      where: { userId: params.recipientUserId },
      select: { token: true },
    });

    const tokens = deviceTokens.map((d) => d.token);
    if (tokens.length === 0) {
      return { pushedCount: 0, removedTokensCount: 0 };
    }

    if (!this.messaging) {
      return { pushedCount: 0, removedTokensCount: 0 };
    }
    const result = await this.messaging.sendMulticast(tokens, {
      title,
      body,
      data: {
        type: NotificationType.MESSAGE,
        conversationId: params.conversationId,
        listingId: params.listingId,
      },
    });

    if (result.invalidTokens.length > 0) {
      await this.prisma.deviceToken.deleteMany({
        where: {
          userId: params.recipientUserId,
          token: { in: result.invalidTokens },
        },
      });
    }

    return {
      pushedCount: result.successCount,
      removedTokensCount: result.invalidTokens.length,
    };
  }
}
