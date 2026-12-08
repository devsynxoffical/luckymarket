import http from 'node:http';
import { PrismaClient } from '@prisma/client';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { z } from 'zod';
import { prisma as defaultPrisma } from '../config/database';
import { env } from '../config/env';
import {
  defaultFirebaseAuthProvider,
  defaultFirebaseMessagingProvider,
  FirebaseAuthProvider,
  FirebaseMessagingProvider,
} from '../config/firebase';
import { assertActiveUserStatus } from '../middleware/auth.middleware';
import { ConversationService } from '../modules/conversations/conversation.service';
import { MessageService } from '../modules/messages/message.service';
import { sendMessageSchema } from '../modules/messages/message.validation';
import { NotificationService } from '../modules/notifications/notification.service';
import { isBlockedBetween } from '../modules/reports/report.service';

const conversationIdSchema = z.object({
  conversationId: z.string().uuid('Invalid conversationId'),
});

const messageDeliveredSchema = z.object({
  conversationId: z.string().uuid('Invalid conversationId'),
  messageId: z.string().uuid('Invalid messageId'),
});

const socketSendMessageSchema = sendMessageSchema.extend({
  conversationId: z.string().uuid('Invalid conversationId'),
});

export interface SocketServerDeps {
  prisma?: PrismaClient;
  firebaseAuth?: FirebaseAuthProvider;
  messaging?: FirebaseMessagingProvider;
}

type AckCallback = (response: {
  ok: boolean;
  error?: string;
  data?: unknown;
}) => void;

function extractSocketToken(socket: Socket): string | null {
  const authToken = socket.handshake.auth?.token;
  if (typeof authToken === 'string' && authToken.trim().length > 0) {
    return authToken.replace(/^Bearer\s+/i, '').trim();
  }
  const header = socket.handshake.headers.authorization;
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
}

export function createChatSocketServer(
  httpServer: http.Server,
  deps: SocketServerDeps = {},
): SocketIOServer {
  const prisma = deps.prisma ?? defaultPrisma;
  const firebaseAuth = deps.firebaseAuth ?? defaultFirebaseAuthProvider;
  const messaging = deps.messaging ?? defaultFirebaseMessagingProvider;

  const notificationService = new NotificationService(prisma, messaging);
  const conversationService = new ConversationService(prisma);
  const messageService = new MessageService(prisma, notificationService);

  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN.split(','),
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token = extractSocketToken(socket);
      if (!token) {
        return next(new Error('Unauthorized: missing Firebase ID token'));
      }

      const decoded = await firebaseAuth.verifyIdToken(token);
      const user = await prisma.user.findUnique({
        where: { firebaseUid: decoded.uid },
        select: {
          id: true,
          firebaseUid: true,
          name: true,
          status: true,
          deletedAt: true,
        },
      });

      if (!user) {
        return next(new Error('Unauthorized: user account not synchronized'));
      }

      assertActiveUserStatus(user.status, user.deletedAt);

      socket.data.userId = user.id;
      socket.data.firebaseUid = user.firebaseUid;
      socket.data.userName = user.name;
      return next();
    } catch {
      return next(new Error('Unauthorized: invalid Firebase ID token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = String(socket.data.userId);
    const userRoom = `user:${userId}`;
    void socket.join(userRoom);

    const verifyMembership = async (conversationId: string) => {
      const conv = await prisma.conversation.findUnique({
        where: { id: conversationId },
        select: { id: true, buyerId: true, sellerId: true },
      });
      if (!conv) {
        throw new Error('Conversation not found');
      }
      if (conv.buyerId !== userId && conv.sellerId !== userId) {
        throw new Error('Forbidden: not a conversation participant');
      }
      const blocked = await isBlockedBetween(prisma, conv.buyerId, conv.sellerId);
      if (blocked) {
        throw new Error('Forbidden: user communication is blocked');
      }
      const peerId = conv.buyerId === userId ? conv.sellerId : conv.buyerId;
      return { conv, peerId };
    };

    socket.on(
      'conversation:join',
      async (rawPayload: unknown, ack?: AckCallback) => {
        try {
          const { conversationId } = conversationIdSchema.parse(rawPayload);
          await verifyMembership(conversationId);
          await socket.join(`conversation:${conversationId}`);
          ack?.({ ok: true, data: { conversationId } });
        } catch (err) {
          ack?.({
            ok: false,
            error: err instanceof Error ? err.message : 'Unable to join room',
          });
        }
      },
    );

    socket.on(
      'message:send',
      async (rawPayload: unknown, ack?: AckCallback) => {
        try {
          const payload = socketSendMessageSchema.parse(rawPayload);
          const result = await messageService.sendMessage(
            payload.conversationId,
            userId,
            {
              body: payload.body,
              ...(payload.clientMessageId
                ? { clientMessageId: payload.clientMessageId }
                : {}),
            },
          );

          if (!result.duplicate) {
            io.to(`conversation:${payload.conversationId}`)
              .to(`user:${result.recipientId}`)
              .to(`user:${userId}`)
              .emit('message:new', result.message);
          }

          ack?.({ ok: true, data: result.message });
        } catch (err) {
          ack?.({
            ok: false,
            error: err instanceof Error ? err.message : 'Message send failed',
          });
        }
      },
    );

    socket.on(
      'message:delivered',
      async (rawPayload: unknown, ack?: AckCallback) => {
        try {
          const payload = messageDeliveredSchema.parse(rawPayload);
          const { peerId } = await verifyMembership(payload.conversationId);
          const eventPayload = {
            conversationId: payload.conversationId,
            messageId: payload.messageId,
            deliveredToUserId: userId,
            deliveredAt: new Date().toISOString(),
          };
          io.to(`conversation:${payload.conversationId}`)
            .to(`user:${peerId}`)
            .emit('message:delivered', eventPayload);
          ack?.({ ok: true, data: eventPayload });
        } catch (err) {
          ack?.({
            ok: false,
            error: err instanceof Error ? err.message : 'Delivery ack failed',
          });
        }
      },
    );

    const handleReadEvent = async (
      rawPayload: unknown,
      ack?: AckCallback,
    ) => {
      try {
        const { conversationId } = conversationIdSchema.parse(rawPayload);
        const result = await conversationService.markConversationRead(
          conversationId,
          userId,
        );
        const eventPayload = {
          conversationId: result.conversationId,
          readByUserId: result.readByUserId,
          updatedCount: result.updatedCount,
          readAt: result.readAt,
        };
        io.to(`conversation:${conversationId}`)
          .to(`user:${result.peerId}`)
          .emit('conversation:read', eventPayload);
        io.to(`conversation:${conversationId}`)
          .to(`user:${result.peerId}`)
          .emit('message:read', eventPayload);
        ack?.({ ok: true, data: eventPayload });
      } catch (err) {
        ack?.({
          ok: false,
          error: err instanceof Error ? err.message : 'Read update failed',
        });
      }
    };

    socket.on('message:read', handleReadEvent);
    socket.on('conversation:read', handleReadEvent);

    socket.on('typing:start', async (rawPayload: unknown) => {
      try {
        const { conversationId } = conversationIdSchema.parse(rawPayload);
        const { peerId } = await verifyMembership(conversationId);
        socket
          .to(`conversation:${conversationId}`)
          .to(`user:${peerId}`)
          .emit('typing:start', { conversationId, userId });
      } catch {
        // Ignore unauthorized or invalid typing events.
      }
    });

    socket.on('typing:stop', async (rawPayload: unknown) => {
      try {
        const { conversationId } = conversationIdSchema.parse(rawPayload);
        const { peerId } = await verifyMembership(conversationId);
        socket
          .to(`conversation:${conversationId}`)
          .to(`user:${peerId}`)
          .emit('typing:stop', { conversationId, userId });
      } catch {
        // Ignore unauthorized or invalid typing events.
      }
    });
  });

  return io;
}
