import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import test from 'node:test';
import {
  ListingStatus,
  NotificationType,
  Prisma,
  PrismaClient,
  RoleName,
  UserStatus,
} from '@prisma/client';
import { io as ioClient, Socket as ClientSocket } from 'socket.io-client';
import { createApp } from '../../src/app';
import {
  DecodedFirebaseUser,
  FirebaseAuthProvider,
  FirebaseMessagingProvider,
} from '../../src/config/firebase';
import { AppError } from '../../src/middleware/error_handler';
import { createChatSocketServer } from '../../src/sockets/chat.socket';

interface ConvRow {
  id: string;
  listingId: string;
  buyerId: string;
  sellerId: string;
  lastMessageAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface MsgRow {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  isRead: boolean;
  readAt: Date | null;
  createdAt: Date;
}

function createChatMockPrisma() {
  const buyerId = 'aaaa1111-1111-4111-8111-111111111111';
  const sellerId = 'bbbb2222-2222-4222-8222-222222222222';
  const outsiderId = 'cccc3333-3333-4333-8333-333333333333';
  const listingId = 'dddd4444-4444-4444-8444-444444444444';

  const users = new Map([
    [
      'fb-buyer',
      {
        id: buyerId,
        firebaseUid: 'fb-buyer',
        name: 'Buyer Ali',
        email: 'buyer@lakkimarket.pk',
        phone: null,
        avatarUrl: null,
        status: UserStatus.ACTIVE,
        isVerified: true,
        deletedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        roles: [{ role: { name: RoleName.USER } }],
        settings: {
          language: 'en',
          themeMode: 'light',
          notificationsEnabled: true,
        },
      },
    ],
    [
      'fb-seller',
      {
        id: sellerId,
        firebaseUid: 'fb-seller',
        name: 'Seller Khan',
        email: 'seller@lakkimarket.pk',
        phone: null,
        avatarUrl: null,
        status: UserStatus.ACTIVE,
        isVerified: true,
        deletedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        roles: [{ role: { name: RoleName.USER } }],
        settings: {
          language: 'en',
          themeMode: 'light',
          notificationsEnabled: true,
        },
      },
    ],
    [
      'fb-outsider',
      {
        id: outsiderId,
        firebaseUid: 'fb-outsider',
        name: 'Outsider',
        email: 'outsider@lakkimarket.pk',
        phone: null,
        avatarUrl: null,
        status: UserStatus.ACTIVE,
        isVerified: true,
        deletedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        roles: [{ role: { name: RoleName.USER } }],
        settings: {
          language: 'en',
          themeMode: 'light',
          notificationsEnabled: true,
        },
      },
    ],
  ]);

  const listing = {
    id: listingId,
    sellerId,
    title: 'Honda CG 125 2024',
    price: new Prisma.Decimal(235000),
    status: ListingStatus.APPROVED,
    deletedAt: null,
    images: [{ url: 'https://res.cloudinary.com/demo/cg125.jpg' }],
  };

  const conversations: ConvRow[] = [];
  const messages: MsgRow[] = [];
  const blocks: Array<{ id: string; blockerId: string; blockedId: string; createdAt: Date }> = [];
  const deviceTokens: Array<{
    id: string;
    userId: string;
    token: string;
    platform: string;
    createdAt: Date;
    updatedAt: Date;
  }> = [];
  const notifications: Array<{
    id: string;
    userId: string;
    type: NotificationType;
    title: string;
    body: string;
    data: unknown;
    isRead: boolean;
    readAt: Date | null;
    createdAt: Date;
  }> = [];
  const userReports: Array<Record<string, unknown>> = [];

  const getUserById = (id: string) =>
    Array.from(users.values()).find((u) => u.id === id)!;

  const hydrateConversation = (c: ConvRow) => {
    const convMessages = messages
      .filter((m) => m.conversationId === c.id)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const buyer = getUserById(c.buyerId);
    const seller = getUserById(c.sellerId);

    return {
      ...c,
      listing,
      buyer: {
        id: buyer.id,
        name: buyer.name,
        avatarUrl: buyer.avatarUrl,
        isVerified: buyer.isVerified,
      },
      seller: {
        id: seller.id,
        name: seller.name,
        avatarUrl: seller.avatarUrl,
        isVerified: seller.isVerified,
      },
      messages: convMessages.slice(0, 1),
    };
  };

  const client = {
    $transaction: async <T>(fn: (tx: typeof client) => Promise<T>) => fn(client),
    user: {
      findUnique: async ({
        where,
      }: {
        where: { id?: string; firebaseUid?: string };
      }) => {
        if (where.firebaseUid) return users.get(where.firebaseUid) ?? null;
        if (where.id) {
          return (
            Array.from(users.values()).find((u) => u.id === where.id) ?? null
          );
        }
        return null;
      },
    },
    userSetting: {
      findUnique: async ({ where }: { where: { userId: string } }) => {
        const user = getUserById(where.userId);
        return user ? { notificationsEnabled: user.settings.notificationsEnabled } : null;
      },
    },
    listing: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        where.id === listingId ? listing : null,
    },
    userBlock: {
      findFirst: async ({
        where,
      }: {
        where: { OR: Array<{ blockerId: string; blockedId: string }> };
      }) =>
        blocks.find((b) =>
          where.OR.some(
            (cond) =>
              cond.blockerId === b.blockerId && cond.blockedId === b.blockedId,
          ),
        ) ?? null,
      findUnique: async ({
        where,
      }: {
        where: { blockerId_blockedId: { blockerId: string; blockedId: string } };
      }) =>
        blocks.find(
          (b) =>
            b.blockerId === where.blockerId_blockedId.blockerId &&
            b.blockedId === where.blockerId_blockedId.blockedId,
        ) ?? null,
      findMany: async ({
        where,
      }: {
        where: { blockerId?: string; OR?: Array<{ blockerId?: string; blockedId?: string }> };
      }) =>
        blocks.filter((b) => {
          if (where.blockerId) return b.blockerId === where.blockerId;
          if (where.OR) {
            return where.OR.some(
              (cond) =>
                (cond.blockerId && b.blockerId === cond.blockerId) ||
                (cond.blockedId && b.blockedId === cond.blockedId),
            );
          }
          return true;
        }),
      create: async ({ data }: { data: { blockerId: string; blockedId: string } }) => {
        const created = {
          id: crypto.randomUUID(),
          createdAt: new Date(),
          ...data,
        };
        blocks.push(created);
        return created;
      },
      deleteMany: async ({
        where,
      }: {
        where: { blockerId: string; blockedId: string };
      }) => {
        for (let i = blocks.length - 1; i >= 0; i--) {
          if (
            blocks[i].blockerId === where.blockerId &&
            blocks[i].blockedId === where.blockedId
          ) {
            blocks.splice(i, 1);
          }
        }
        return { count: 1 };
      },
    },
    userReport: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: crypto.randomUUID(), createdAt: new Date(), ...data };
        userReports.push(row);
        return row;
      },
    },
    conversation: {
      findUnique: async ({
        where,
      }: {
        where: {
          id?: string;
          listingId_buyerId_sellerId?: {
            listingId: string;
            buyerId: string;
            sellerId: string;
          };
        };
      }) => {
        const found = conversations.find((c) => {
          if (where.id) return c.id === where.id;
          if (where.listingId_buyerId_sellerId) {
            return (
              c.listingId === where.listingId_buyerId_sellerId.listingId &&
              c.buyerId === where.listingId_buyerId_sellerId.buyerId &&
              c.sellerId === where.listingId_buyerId_sellerId.sellerId
            );
          }
          return false;
        });
        return found ? hydrateConversation(found) : null;
      },
      findMany: async () => conversations.map(hydrateConversation),
      count: async () => conversations.length,
      create: async ({
        data,
      }: {
        data: { listingId: string; buyerId: string; sellerId: string };
      }) => {
        const now = new Date();
        const created: ConvRow = {
          id: crypto.randomUUID(),
          ...data,
          lastMessageAt: null,
          createdAt: now,
          updatedAt: now,
        };
        conversations.push(created);
        return hydrateConversation(created);
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { lastMessageAt?: Date };
      }) => {
        const conv = conversations.find((c) => c.id === where.id);
        if (!conv) throw new Error('Conversation not found');
        if (data.lastMessageAt) conv.lastMessageAt = data.lastMessageAt;
        conv.updatedAt = new Date();
        return hydrateConversation(conv);
      },
    },
    message: {
      count: async ({
        where,
      }: {
        where: {
          conversationId: string;
          senderId?: { not: string };
          isRead?: boolean;
        };
      }) =>
        messages.filter(
          (m) =>
            m.conversationId === where.conversationId &&
            (where.senderId?.not ? m.senderId !== where.senderId.not : true) &&
            (where.isRead !== undefined ? m.isRead === where.isRead : true),
        ).length,
      findMany: async ({
        where,
        skip = 0,
        take = 30,
      }: {
        where: { conversationId: string };
        skip?: number;
        take?: number;
      }) =>
        messages
          .filter((m) => m.conversationId === where.conversationId)
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .slice(skip, skip + take),
      create: async ({
        data,
      }: {
        data: { conversationId: string; senderId: string; body: string };
      }) => {
        const created: MsgRow = {
          id: crypto.randomUUID(),
          conversationId: data.conversationId,
          senderId: data.senderId,
          body: data.body,
          isRead: false,
          readAt: null,
          createdAt: new Date(),
        };
        messages.push(created);
        return created;
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: {
          conversationId: string;
          senderId: { not: string };
          isRead: boolean;
        };
        data: { isRead: boolean; readAt: Date };
      }) => {
        let count = 0;
        for (const m of messages) {
          if (
            m.conversationId === where.conversationId &&
            m.senderId !== where.senderId.not &&
            m.isRead === where.isRead
          ) {
            m.isRead = data.isRead;
            m.readAt = data.readAt;
            count += 1;
          }
        }
        return { count };
      },
    },
    deviceToken: {
      upsert: async ({
        where,
        update,
        create,
      }: {
        where: { token: string };
        update: { userId: string; platform: string };
        create: { userId: string; token: string; platform: string };
      }) => {
        const existing = deviceTokens.find((d) => d.token === where.token);
        if (existing) {
          existing.userId = update.userId;
          existing.platform = update.platform;
          existing.updatedAt = new Date();
          return existing;
        }
        const created = {
          id: crypto.randomUUID(),
          ...create,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        deviceTokens.push(created);
        return created;
      },
      findMany: async ({ where }: { where: { userId: string } }) =>
        deviceTokens.filter((d) => d.userId === where.userId),
      deleteMany: async ({
        where,
      }: {
        where: { userId: string; token?: string | { in: string[] } };
      }) => {
        for (let i = deviceTokens.length - 1; i >= 0; i--) {
          const d = deviceTokens[i];
          if (d.userId !== where.userId) continue;
          if (typeof where.token === 'string' && d.token !== where.token) continue;
          if (
            typeof where.token === 'object' &&
            !where.token.in.includes(d.token)
          ) {
            continue;
          }
          deviceTokens.splice(i, 1);
        }
        return { count: 1 };
      },
    },
    notification: {
      create: async ({
        data,
      }: {
        data: {
          userId: string;
          type: NotificationType;
          title: string;
          body: string;
          data?: unknown;
        };
      }) => {
        const created = {
          id: crypto.randomUUID(),
          userId: data.userId,
          type: data.type,
          title: data.title,
          body: data.body,
          data: data.data ?? null,
          isRead: false,
          readAt: null,
          createdAt: new Date(),
        };
        notifications.push(created);
        return created;
      },
      findMany: async ({ where }: { where: { userId: string } }) =>
        notifications.filter((n) => n.userId === where.userId),
      count: async ({
        where,
      }: {
        where: { userId: string; isRead?: boolean };
      }) =>
        notifications.filter(
          (n) =>
            n.userId === where.userId &&
            (where.isRead !== undefined ? n.isRead === where.isRead : true),
        ).length,
      findUnique: async ({ where }: { where: { id: string } }) =>
        notifications.find((n) => n.id === where.id) ?? null,
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { isRead: boolean; readAt: Date };
      }) => {
        const n = notifications.find((x) => x.id === where.id)!;
        n.isRead = data.isRead;
        n.readAt = data.readAt;
        return n;
      },
    },
  };

  return {
    prisma: client as unknown as PrismaClient,
    buyerId,
    sellerId,
    outsiderId,
    listingId,
    messages,
    deviceTokens,
    notifications,
    userReports,
  };
}

const mockFirebaseAuth: FirebaseAuthProvider = {
  isConfigured: () => true,
  verifyIdToken: async (token: string): Promise<DecodedFirebaseUser> => {
    if (token === 'buyer-token') {
      return {
        uid: 'fb-buyer',
        email: 'buyer@lakkimarket.pk',
        emailVerified: true,
        name: 'Buyer Ali',
        picture: null,
        phoneNumber: null,
        signInProvider: 'password',
      };
    }
    if (token === 'seller-token') {
      return {
        uid: 'fb-seller',
        email: 'seller@lakkimarket.pk',
        emailVerified: true,
        name: 'Seller Khan',
        picture: null,
        phoneNumber: null,
        signInProvider: 'password',
      };
    }
    if (token === 'outsider-token') {
      return {
        uid: 'fb-outsider',
        email: 'outsider@lakkimarket.pk',
        emailVerified: true,
        name: 'Outsider',
        picture: null,
        phoneNumber: null,
        signInProvider: 'password',
      };
    }
    throw new AppError(401, 'Invalid token');
  },
  revokeRefreshTokens: async () => {},
  deleteUser: async () => {},
};

function createMockMessaging() {
  const deliveries: Array<{ tokens: string[]; title: string; body: string }> =
    [];

  const provider: FirebaseMessagingProvider = {
    isConfigured: () => true,
    sendMulticast: async (tokens, payload) => {
      deliveries.push({ tokens, title: payload.title, body: payload.body });
      const invalidTokens = tokens.filter((t) => t.startsWith('invalid_'));
      return {
        successCount: tokens.length - invalidTokens.length,
        failureCount: invalidTokens.length,
        invalidTokens,
      };
    },
  };

  return { provider, deliveries };
}

function connectSocket(url: string, token?: string): Promise<ClientSocket> {
  return new Promise((resolve, reject) => {
    const socket = ioClient(url, {
      auth: token ? { token } : undefined,
      transports: ['websocket'],
      reconnection: false,
    });
    socket.on('connect', () => resolve(socket));
    socket.on('connect_error', (err) => {
      socket.close();
      reject(err);
    });
  });
}

test('Phase 6: Conversations, Real-time Socket.IO, Block/Report & FCM Push Notifications', async () => {
  const mockDb = createChatMockPrisma();
  const mockFcm = createMockMessaging();
  const app = createApp({
    prisma: mockDb.prisma,
    firebaseAuth: mockFirebaseAuth,
    firebaseMessaging: mockFcm.provider,
  });
  const server = http.createServer(app);
  const io = createChatSocketServer(server, {
    prisma: mockDb.prisma,
    firebaseAuth: mockFirebaseAuth,
    messaging: mockFcm.provider,
  });

  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const socketsToClose: ClientSocket[] = [];

  try {
    // 1. Register multiple FCM tokens for seller (one valid, one invalid for cleanup test)
    const tokenRes1 = await fetch(
      `${baseUrl}/api/v1/notifications/device-token`,
      {
        method: 'POST',
        headers: {
          Authorization: 'Bearer seller-token',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          token: 'valid_fcm_seller_device_1',
          platform: 'android',
        }),
      },
    );
    assert.equal(tokenRes1.status, 201);

    const tokenRes2 = await fetch(
      `${baseUrl}/api/v1/notifications/device-token`,
      {
        method: 'POST',
        headers: {
          Authorization: 'Bearer seller-token',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          token: 'invalid_fcm_seller_expired',
          platform: 'ios',
        }),
      },
    );
    assert.equal(tokenRes2.status, 201);
    assert.equal(mockDb.deviceTokens.length, 2);

    // 2. Create conversation & verify duplicate prevention
    const convCreateRes = await fetch(`${baseUrl}/api/v1/conversations`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer buyer-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ listingId: mockDb.listingId }),
    });
    assert.equal(convCreateRes.status, 201);
    const convCreateBody = (await convCreateRes.json()) as {
      data: { id: string };
    };
    const conversationId = convCreateBody.data.id;

    const convDupRes = await fetch(`${baseUrl}/api/v1/conversations`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer buyer-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ listingId: mockDb.listingId }),
    });
    assert.equal(convDupRes.status, 200);
    const convDupBody = (await convDupRes.json()) as {
      data: { id: string };
    };
    assert.equal(convDupBody.data.id, conversationId);

    // 3. Unauthorized user cannot access conversation via REST -> 403
    const outsiderRestRes = await fetch(
      `${baseUrl}/api/v1/conversations/${conversationId}/messages`,
      { headers: { Authorization: 'Bearer outsider-token' } },
    );
    assert.equal(outsiderRestRes.status, 403);

    // 4. Socket auth rejects missing/invalid tokens
    await assert.rejects(() => connectSocket(baseUrl));
    await assert.rejects(() => connectSocket(baseUrl, 'bad-token'));

    // 5. Connect buyer, seller device 1, seller device 2 (multi-device), and outsider
    const buyerSocket = await connectSocket(baseUrl, 'buyer-token');
    const sellerSocket1 = await connectSocket(baseUrl, 'seller-token');
    const sellerSocket2 = await connectSocket(baseUrl, 'seller-token');
    const outsiderSocket = await connectSocket(baseUrl, 'outsider-token');
    socketsToClose.push(
      buyerSocket,
      sellerSocket1,
      sellerSocket2,
      outsiderSocket,
    );

    // Outsider cannot join conversation room
    const outsiderJoinAck = await new Promise<{ ok: boolean; error?: string }>(
      (resolve) => {
        outsiderSocket.emit(
          'conversation:join',
          { conversationId },
          (res: { ok: boolean; error?: string }) => resolve(res),
        );
      },
    );
    assert.equal(outsiderJoinAck.ok, false);

    // Buyer & Seller join conversation room
    await new Promise<void>((resolve) => {
      buyerSocket.emit('conversation:join', { conversationId }, () => resolve());
    });
    await new Promise<void>((resolve) => {
      sellerSocket1.emit('conversation:join', { conversationId }, () =>
        resolve(),
      );
    });

    // 6. Typing events broadcast to peer & are NOT stored in DB
    const msgCountBeforeTyping = mockDb.messages.length;
    const typingPromise = new Promise<{ conversationId: string; userId: string }>(
      (resolve) => {
        sellerSocket1.once('typing:start', resolve);
      },
    );
    buyerSocket.emit('typing:start', { conversationId });
    const typingData = await typingPromise;
    assert.equal(typingData.conversationId, conversationId);
    assert.equal(typingData.userId, mockDb.buyerId);
    assert.equal(mockDb.messages.length, msgCountBeforeTyping);

    // 7. Send message via Socket.IO -> both seller devices receive message:new, FCM sent, invalid token cleaned up
    const seller1Received = new Promise<{ id: string; body: string }>(
      (resolve) => {
        sellerSocket1.once('message:new', resolve);
      },
    );
    const seller2Received = new Promise<{ id: string; body: string }>(
      (resolve) => {
        sellerSocket2.once('message:new', resolve);
      },
    );

    const sendAck = await new Promise<{
      ok: boolean;
      data?: { id: string; body: string };
    }>((resolve) => {
      buyerSocket.emit(
        'message:send',
        {
          conversationId,
          body: 'Assalam-o-Alaikum, is final price 225,000?',
          clientMessageId: 'client-msg-1',
        },
        resolve,
      );
    });
    assert.equal(sendAck.ok, true);
    const [m1, m2] = await Promise.all([seller1Received, seller2Received]);
    assert.equal(m1.id, sendAck.data?.id);
    assert.equal(m2.id, sendAck.data?.id);

    // FCM delivered to both tokens, and invalid token was auto-cleaned!
    assert.equal(mockFcm.deliveries.length, 1);
    assert.equal(mockDb.deviceTokens.length, 1);
    assert.equal(mockDb.deviceTokens[0].token, 'valid_fcm_seller_device_1');

    // 8. Reconnect duplicate prevention with same clientMessageId
    const dupSendAck = await new Promise<{
      ok: boolean;
      data?: { id: string };
    }>((resolve) => {
      buyerSocket.emit(
        'message:send',
        {
          conversationId,
          body: 'Assalam-o-Alaikum, is final price 225,000?',
          clientMessageId: 'client-msg-1',
        },
        resolve,
      );
    });
    assert.equal(dupSendAck.ok, true);
    assert.equal(dupSendAck.data?.id, sendAck.data?.id);
    assert.equal(mockDb.messages.length, 1);

    // 9. Delivery & Read receipts via Socket.IO
    const readPromise = new Promise<{ updatedCount: number }>((resolve) => {
      buyerSocket.once('conversation:read', resolve);
    });
    sellerSocket1.emit('conversation:read', { conversationId });
    const readPayload = await readPromise;
    assert.equal(readPayload.updatedCount, 1);

    // 10. REST pagination & notifications markAsRead
    await fetch(`${baseUrl}/api/v1/conversations/${conversationId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer seller-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ body: 'Wa Alaikum Assalam, yes come inspect.' }),
    });
    const page1Res = await fetch(
      `${baseUrl}/api/v1/conversations/${conversationId}/messages?page=1&limit=1`,
      { headers: { Authorization: 'Bearer buyer-token' } },
    );
    assert.equal(page1Res.status, 200);
    const page1Body = (await page1Res.json()) as {
      data: { items: Array<unknown>; pagination: { total: number; totalPages: number } };
    };
    assert.equal(page1Body.data.items.length, 1);
    assert.equal(page1Body.data.pagination.total, 2);
    assert.equal(page1Body.data.pagination.totalPages, 2);

    // Seller notifications fetched & marked as read
    const notifListRes = await fetch(`${baseUrl}/api/v1/notifications`, {
      headers: { Authorization: 'Bearer seller-token' },
    });
    assert.equal(notifListRes.status, 200);
    const notifListBody = (await notifListRes.json()) as {
      data: { items: Array<{ id: string }>; unreadCount: number };
    };
    assert.equal(notifListBody.data.items.length, 1);
    const notifReadRes = await fetch(
      `${baseUrl}/api/v1/notifications/${notifListBody.data.items[0].id}/read`,
      {
        method: 'PATCH',
        headers: { Authorization: 'Bearer seller-token' },
      },
    );
    assert.equal(notifReadRes.status, 200);

    // 11. Block & Report enforcement on REST and Socket.IO
    const reportRes = await fetch(`${baseUrl}/api/v1/reports/users`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer seller-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        reportedUserId: mockDb.buyerId,
        conversationId,
        reason: 'SPAM',
        details: 'Repeated lowball offers',
      }),
    });
    assert.equal(reportRes.status, 201);

    const blockRes = await fetch(`${baseUrl}/api/v1/reports/blocks`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer seller-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ userId: mockDb.buyerId }),
    });
    assert.equal(blockRes.status, 201);

    // Blocked user cannot send via REST -> 403
    const blockedRestSend = await fetch(
      `${baseUrl}/api/v1/conversations/${conversationId}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: 'Bearer buyer-token',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ body: 'Hello?' }),
      },
    );
    assert.equal(blockedRestSend.status, 403);

    // Blocked user cannot bypass via Socket.IO
    const blockedSocketAck = await new Promise<{ ok: boolean; error?: string }>(
      (resolve) => {
        buyerSocket.emit(
          'message:send',
          { conversationId, body: 'Bypass attempt' },
          resolve,
        );
      },
    );
    assert.equal(blockedSocketAck.ok, false);
  } finally {
    for (const sock of socketsToClose) {
      sock.close();
    }
    io.close();
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
