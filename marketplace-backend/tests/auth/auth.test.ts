import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import test from 'node:test';
import { PrismaClient, RoleName, UserStatus } from '@prisma/client';
import { createApp } from '../../src/app';
import {
  DecodedFirebaseUser,
  FirebaseAuthProvider,
} from '../../src/config/firebase';
import { AppError } from '../../src/middleware/error_handler';

interface MockUserRecord {
  id: string;
  firebaseUid: string;
  name: string;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
  status: UserStatus;
  isVerified: boolean;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface MockRoleRecord {
  id: string;
  name: RoleName;
  description: string | null;
}

interface MockUserRoleRecord {
  userId: string;
  roleId: string;
}

interface MockUserSettingRecord {
  userId: string;
  language: string;
  themeMode: string;
  notificationsEnabled: boolean;
}

function createMockStore() {
  const users = new Map<string, MockUserRecord>();
  const roles = new Map<RoleName, MockRoleRecord>();
  const userRoles: MockUserRoleRecord[] = [];
  const settings = new Map<string, MockUserSettingRecord>();
  const deviceTokens: Array<{ userId: string; token: string }> = [];
  const pausedListingOwners: string[] = [];

  const hydrateUser = (user: MockUserRecord | undefined) => {
    if (!user) return null;
    const assignedRoles = userRoles
      .filter((ur) => ur.userId === user.id)
      .map((ur) => {
        const role = Array.from(roles.values()).find((r) => r.id === ur.roleId);
        return role ? { role: { name: role.name } } : null;
      })
      .filter((entry): entry is { role: { name: RoleName } } => entry !== null);

    const userSetting = settings.get(user.id) ?? null;
    return {
      ...user,
      roles: assignedRoles,
      settings: userSetting
        ? {
            language: userSetting.language,
            themeMode: userSetting.themeMode,
            notificationsEnabled: userSetting.notificationsEnabled,
          }
        : null,
    };
  };

  const client = {
    $transaction: async <T>(fn: (tx: typeof client) => Promise<T>) =>
      fn(client),
    role: {
      upsert: async ({
        where,
        create,
      }: {
        where: { name: RoleName };
        create: { name: RoleName; description?: string };
      }) => {
        const existing = roles.get(where.name);
        if (existing) return existing;
        const created: MockRoleRecord = {
          id: crypto.randomUUID(),
          name: create.name,
          description: create.description ?? null,
        };
        roles.set(where.name, created);
        return created;
      },
    },
    user: {
      findUnique: async ({
        where,
      }: {
        where: { id?: string; firebaseUid?: string; email?: string };
      }) => {
        const found = Array.from(users.values()).find((u) => {
          if (where.id) return u.id === where.id;
          if (where.firebaseUid) return u.firebaseUid === where.firebaseUid;
          if (where.email) return u.email === where.email;
          return false;
        });
        return hydrateUser(found);
      },
      create: async ({
        data,
      }: {
        data: {
          firebaseUid: string;
          name: string;
          email: string | null;
          phone: string | null;
          avatarUrl: string | null;
          isVerified: boolean;
          roles?: { create: { roleId: string } };
          settings?: { create: Omit<MockUserSettingRecord, 'userId'> };
        };
      }) => {
        const now = new Date();
        const created: MockUserRecord = {
          id: crypto.randomUUID(),
          firebaseUid: data.firebaseUid,
          name: data.name,
          email: data.email,
          phone: data.phone,
          avatarUrl: data.avatarUrl,
          status: UserStatus.ACTIVE,
          isVerified: data.isVerified,
          deletedAt: null,
          createdAt: now,
          updatedAt: now,
        };
        users.set(created.id, created);
        if (data.roles?.create) {
          userRoles.push({
            userId: created.id,
            roleId: data.roles.create.roleId,
          });
        }
        if (data.settings?.create) {
          settings.set(created.id, {
            userId: created.id,
            ...data.settings.create,
          });
        }
        return hydrateUser(created);
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<MockUserRecord>;
      }) => {
        const existing = users.get(where.id);
        if (!existing) throw new Error('User not found');
        const updated: MockUserRecord = {
          ...existing,
          ...data,
          updatedAt: new Date(),
        };
        users.set(where.id, updated);
        return hydrateUser(updated);
      },
    },
    userRole: {
      create: async ({ data }: { data: MockUserRoleRecord }) => {
        userRoles.push(data);
        return data;
      },
    },
    userSetting: {
      create: async ({ data }: { data: { userId: string } }) => {
        const created: MockUserSettingRecord = {
          userId: data.userId,
          language: 'en',
          themeMode: 'light',
          notificationsEnabled: true,
        };
        settings.set(data.userId, created);
        return created;
      },
      upsert: async ({
        where,
        update,
        create,
      }: {
        where: { userId: string };
        update: Partial<MockUserSettingRecord>;
        create: MockUserSettingRecord;
      }) => {
        const existing = settings.get(where.userId);
        const next: MockUserSettingRecord = existing
          ? { ...existing, ...update }
          : create;
        settings.set(where.userId, next);
        return next;
      },
    },
    deviceToken: {
      deleteMany: async ({
        where,
      }: {
        where: { userId: string; token?: string };
      }) => {
        for (let i = deviceTokens.length - 1; i >= 0; i--) {
          const item = deviceTokens[i];
          if (
            item.userId === where.userId &&
            (!where.token || item.token === where.token)
          ) {
            deviceTokens.splice(i, 1);
          }
        }
        return { count: 1 };
      },
    },
    listing: {
      updateMany: async ({
        where,
      }: {
        where: { sellerId: string };
      }) => {
        pausedListingOwners.push(where.sellerId);
        return { count: 0 };
      },
    },
  };

  return {
    prisma: client as unknown as PrismaClient,
    users,
    roles,
    userRoles,
    deviceTokens,
    pausedListingOwners,
  };
}

function createMockFirebaseAuth(
  tokenMap: Record<string, DecodedFirebaseUser>,
): {
  provider: FirebaseAuthProvider;
  revokedUids: string[];
  deletedUids: string[];
} {
  const revokedUids: string[] = [];
  const deletedUids: string[] = [];

  const provider: FirebaseAuthProvider = {
    isConfigured: () => true,
    verifyIdToken: async (token: string) => {
      if (token === 'expired-token') {
        throw new AppError(401, 'Firebase ID token has expired');
      }
      const user = tokenMap[token];
      if (!user) {
        throw new AppError(401, 'Invalid Firebase ID token');
      }
      return user;
    },
    revokeRefreshTokens: async (uid: string) => {
      revokedUids.push(uid);
    },
    deleteUser: async (uid: string) => {
      deletedUids.push(uid);
    },
  };

  return { provider, revokedUids, deletedUids };
}

async function withServer(
  prisma: PrismaClient,
  firebaseAuth: FirebaseAuthProvider,
  fn: (baseUrl: string) => Promise<void>,
) {
  const app = createApp({ prisma, firebaseAuth });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
}

test('Auth & User flow: token verification, sync, duplicate UID, profile CRUD, logout, and RBAC', async () => {
  const store = createMockStore();
  const tokenMap: Record<string, DecodedFirebaseUser> = {
    'valid-user-token': {
      uid: 'firebase-uid-user-1',
      email: 'buyer@lakkimarket.pk',
      emailVerified: true,
      name: 'Ali Khan',
      picture: 'https://example.com/ali.jpg',
      phoneNumber: '+923001234567',
      signInProvider: 'password',
    },
    'valid-admin-token': {
      uid: 'firebase-uid-admin-1',
      email: 'admin@lakkimarket.pk',
      emailVerified: true,
      name: 'Admin User',
      picture: null,
      phoneNumber: null,
      signInProvider: 'google.com',
    },
  };
  const mockFb = createMockFirebaseAuth(tokenMap);

  await withServer(store.prisma, mockFb.provider, async (baseUrl) => {
    // 1. Missing token -> 401
    const unauthRes = await fetch(`${baseUrl}/api/v1/users/me`);
    assert.equal(unauthRes.status, 401);

    // 2. Expired / invalid token -> 401
    const expiredRes = await fetch(`${baseUrl}/api/v1/auth/sync`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer expired-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });
    assert.equal(expiredRes.status, 401);

    // 3. Unsynced user calling /auth/me -> 401
    const unsyncedMeRes = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: 'Bearer valid-user-token' },
    });
    assert.equal(unsyncedMeRes.status, 401);

    // 4. POST /auth/sync creates new user (even if client tries passing roles)
    const syncCreateRes = await fetch(`${baseUrl}/api/v1/auth/sync`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-user-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'Ali Khan',
        roles: ['SUPER_ADMIN'],
      }),
    });
    assert.equal(syncCreateRes.status, 201);
    const syncCreateBody = (await syncCreateRes.json()) as {
      success: boolean;
      data: {
        isNewUser: boolean;
        user: {
          id: string;
          firebaseUid: string;
          roles: RoleName[];
          isVerified: boolean;
        };
      };
    };
    assert.equal(syncCreateBody.success, true);
    assert.equal(syncCreateBody.data.isNewUser, true);
    assert.equal(syncCreateBody.data.user.firebaseUid, 'firebase-uid-user-1');
    assert.deepEqual(syncCreateBody.data.user.roles, ['USER']);
    assert.equal(syncCreateBody.data.user.isVerified, true);

    // 5. PATCH /users/me updates profile and rejects privileged fields
    const badPatchRes = await fetch(`${baseUrl}/api/v1/users/me`, {
      method: 'PATCH',
      headers: {
        Authorization: 'Bearer valid-user-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ roles: ['ADMIN'] }),
    });
    assert.equal(badPatchRes.status, 400);

    const patchRes = await fetch(`${baseUrl}/api/v1/users/me`, {
      method: 'PATCH',
      headers: {
        Authorization: 'Bearer valid-user-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'Ali Marwat',
        phone: '+923452652908',
        settings: { themeMode: 'dark', language: 'ur' },
      }),
    });
    assert.equal(patchRes.status, 200);
    const patchBody = (await patchRes.json()) as {
      data: {
        name: string;
        phone: string;
        settings: { themeMode: string; language: string };
      };
    };
    assert.equal(patchBody.data.name, 'Ali Marwat');
    assert.equal(patchBody.data.phone, '+923452652908');
    assert.equal(patchBody.data.settings.themeMode, 'dark');
    assert.equal(patchBody.data.settings.language, 'ur');

    // 6. Duplicate UID handling: re-sync returns 200 and preserves edited name
    const resyncRes = await fetch(`${baseUrl}/api/v1/auth/sync`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-user-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });
    assert.equal(resyncRes.status, 200);
    const resyncBody = (await resyncRes.json()) as {
      data: { isNewUser: boolean; user: { name: string; roles: RoleName[] } };
    };
    assert.equal(resyncBody.data.isNewUser, false);
    assert.equal(resyncBody.data.user.name, 'Ali Marwat');
    assert.deepEqual(resyncBody.data.user.roles, ['USER']);

    // 7. GET /auth/me & GET /users/me return 200
    const authMeRes = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: 'Bearer valid-user-token' },
    });
    assert.equal(authMeRes.status, 200);

    const userMeRes = await fetch(`${baseUrl}/api/v1/users/me`, {
      headers: { Authorization: 'Bearer valid-user-token' },
    });
    assert.equal(userMeRes.status, 200);

    // 8. Unauthorized admin access -> 403 for USER
    const forbiddenAdminRes = await fetch(`${baseUrl}/api/v1/admin/health`, {
      headers: { Authorization: 'Bearer valid-user-token' },
    });
    assert.equal(forbiddenAdminRes.status, 403);

    // 9. Admin role access -> 200 when DB user has ADMIN role
    await fetch(`${baseUrl}/api/v1/auth/sync`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-admin-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });
    const adminDbUser = Array.from(store.users.values()).find(
      (u) => u.firebaseUid === 'firebase-uid-admin-1',
    );
    assert.ok(adminDbUser);
    const adminRole = await store.prisma.role.upsert({
      where: { name: RoleName.ADMIN },
      update: {},
      create: { name: RoleName.ADMIN, description: 'Admin' },
    });
    store.userRoles.push({ userId: adminDbUser.id, roleId: adminRole.id });

    const allowedAdminRes = await fetch(`${baseUrl}/api/v1/admin/health`, {
      headers: { Authorization: 'Bearer valid-admin-token' },
    });
    assert.equal(allowedAdminRes.status, 200);

    // 10. Logout revokes Firebase refresh tokens
    store.deviceTokens.push({
      userId: syncCreateBody.data.user.id,
      token: 'fcm-token-123',
    });
    const logoutRes = await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-user-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ deviceToken: 'fcm-token-123' }),
    });
    assert.equal(logoutRes.status, 200);
    assert.deepEqual(mockFb.revokedUids, ['firebase-uid-user-1']);
    assert.equal(store.deviceTokens.length, 0);

    // 11. DELETE /users/me soft-deletes account and blocks future access
    const deleteRes = await fetch(`${baseUrl}/api/v1/users/me`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer valid-user-token' },
    });
    assert.equal(deleteRes.status, 200);
    assert.deepEqual(mockFb.deletedUids, ['firebase-uid-user-1']);
    assert.ok(
      store.pausedListingOwners.includes(syncCreateBody.data.user.id),
    );

    const afterDeleteRes = await fetch(`${baseUrl}/api/v1/users/me`, {
      headers: { Authorization: 'Bearer valid-user-token' },
    });
    assert.equal(afterDeleteRes.status, 403);
  });
});
