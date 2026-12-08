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

interface CategoryRow {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
  iconName: string | null;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
}

function createCategoryLocationMockPrisma() {
  const categories: CategoryRow[] = [
    {
      id: '11111111-1111-4111-8111-111111111111',
      parentId: null,
      name: 'Mobiles & Tablets',
      slug: 'mobiles-tablets',
      iconName: 'smartphone',
      imageUrl: null,
      sortOrder: 1,
      isActive: true,
    },
    {
      id: '22222222-2222-4222-8222-222222222222',
      parentId: '11111111-1111-4111-8111-111111111111',
      name: 'Mobile Phones',
      slug: 'mobile-phones',
      iconName: null,
      imageUrl: null,
      sortOrder: 1,
      isActive: true,
    },
  ];

  const locations = [
    {
      id: '33333333-3333-4333-8333-333333333333',
      province: 'KPK',
      district: 'Lakki Marwat',
      city: 'Lakki Marwat',
      area: 'Lakki City',
      latitude: 32.6079,
      longitude: 70.9114,
      isActive: true,
      createdAt: new Date(),
    },
    {
      id: '44444444-4444-4444-8444-444444444444',
      province: 'Punjab',
      district: 'Lahore',
      city: 'Lahore',
      area: 'DHA Phase 5',
      latitude: 31.4622,
      longitude: 74.4092,
      isActive: true,
      createdAt: new Date(),
    },
  ];

  const users = new Map<
    string,
    {
      id: string;
      firebaseUid: string;
      name: string;
      email: string;
      phone: null;
      avatarUrl: null;
      status: UserStatus;
      isVerified: boolean;
      deletedAt: null;
      createdAt: Date;
      updatedAt: Date;
      roles: Array<{ role: { name: RoleName } }>;
      settings: { language: string; themeMode: string; notificationsEnabled: boolean };
    }
  >([
    [
      'fb-user',
      {
        id: 'aaaa1111-1111-4111-8111-111111111111',
        firebaseUid: 'fb-user',
        name: 'Regular User',
        email: 'user@lakkimarket.pk',
        phone: null,
        avatarUrl: null,
        status: UserStatus.ACTIVE,
        isVerified: true,
        deletedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        roles: [{ role: { name: RoleName.USER } }],
        settings: { language: 'en', themeMode: 'light', notificationsEnabled: true },
      },
    ],
    [
      'fb-admin',
      {
        id: 'bbbb1111-1111-4111-8111-111111111111',
        firebaseUid: 'fb-admin',
        name: 'Admin User',
        email: 'admin@lakkimarket.pk',
        phone: null,
        avatarUrl: null,
        status: UserStatus.ACTIVE,
        isVerified: true,
        deletedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        roles: [{ role: { name: RoleName.ADMIN } }],
        settings: { language: 'en', themeMode: 'light', notificationsEnabled: true },
      },
    ],
  ]);

  const client = {
    user: {
      findUnique: async ({ where }: { where: { firebaseUid?: string } }) =>
        where.firebaseUid ? (users.get(where.firebaseUid) ?? null) : null,
    },
    category: {
      findMany: async ({
        where,
      }: {
        where?: { parentId?: string | null; isActive?: boolean };
      }) => {
        const filtered = categories.filter((c) => {
          if (where?.parentId !== undefined && c.parentId !== where.parentId) {
            return false;
          }
          if (where?.isActive !== undefined && c.isActive !== where.isActive) {
            return false;
          }
          return true;
        });
        return filtered.map((cat) => ({
          ...cat,
          subcategories: categories.filter(
            (sub) => sub.parentId === cat.id && sub.isActive,
          ),
        }));
      },
      findFirst: async ({
        where,
      }: {
        where: { id?: string; slug?: string; isActive?: boolean };
      }) =>
        categories.find(
          (c) =>
            (where.id ? c.id === where.id : true) &&
            (where.slug ? c.slug === where.slug : true) &&
            (where.isActive !== undefined ? c.isActive === where.isActive : true),
        ) ?? null,
      findUnique: async ({
        where,
      }: {
        where: { id?: string; slug?: string };
      }) =>
        categories.find(
          (c) =>
            (where.id ? c.id === where.id : true) &&
            (where.slug ? c.slug === where.slug : true),
        ) ?? null,
      create: async ({ data }: { data: Omit<CategoryRow, 'id'> }) => {
        const created: CategoryRow = { id: crypto.randomUUID(), ...data };
        categories.push(created);
        return created;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<CategoryRow>;
      }) => {
        const idx = categories.findIndex((c) => c.id === where.id);
        if (idx === -1) throw new Error('Not found');
        categories[idx] = { ...categories[idx], ...data };
        return categories[idx];
      },
    },
    location: {
      findMany: async ({
        where,
      }: {
        where?: { province?: string; district?: string };
      }) =>
        locations.filter(
          (l) =>
            l.isActive &&
            (!where?.province || l.province === where.province) &&
            (!where?.district || l.district === where.district),
        ),
    },
  };

  return client as unknown as PrismaClient;
}

const mockFirebaseAuth: FirebaseAuthProvider = {
  isConfigured: () => true,
  verifyIdToken: async (token: string): Promise<DecodedFirebaseUser> => {
    if (token === 'user-token') {
      return {
        uid: 'fb-user',
        email: 'user@lakkimarket.pk',
        emailVerified: true,
        name: 'Regular User',
        picture: null,
        phoneNumber: null,
        signInProvider: 'password',
      };
    }
    if (token === 'admin-token') {
      return {
        uid: 'fb-admin',
        email: 'admin@lakkimarket.pk',
        emailVerified: true,
        name: 'Admin User',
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

test('Categories & Locations APIs: public read, admin CRUD, and RBAC', async () => {
  const prisma = createCategoryLocationMockPrisma();
  const app = createApp({ prisma, firebaseAuth: mockFirebaseAuth });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));

  try {
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const baseUrl = `http://127.0.0.1:${address.port}`;

    // Public GET categories
    const catsRes = await fetch(`${baseUrl}/api/v1/categories`);
    assert.equal(catsRes.status, 200);
    const catsBody = (await catsRes.json()) as {
      data: Array<{ slug: string; subcategories: Array<{ slug: string }> }>;
    };
    assert.equal(catsBody.data.length, 1);
    assert.equal(catsBody.data[0].slug, 'mobiles-tablets');
    assert.equal(catsBody.data[0].subcategories[0].slug, 'mobile-phones');

    // Public GET subcategories by slug
    const subRes = await fetch(
      `${baseUrl}/api/v1/categories/mobiles-tablets/subcategories`,
    );
    assert.equal(subRes.status, 200);

    // Public GET locations + provinces
    const locRes = await fetch(`${baseUrl}/api/v1/locations?province=KPK`);
    assert.equal(locRes.status, 200);
    const locBody = (await locRes.json()) as {
      data: Array<{ district: string }>;
    };
    assert.equal(locBody.data.length, 1);
    assert.equal(locBody.data[0].district, 'Lakki Marwat');

    const provRes = await fetch(`${baseUrl}/api/v1/locations/provinces`);
    assert.equal(provRes.status, 200);

    // Non-admin cannot create category -> 403
    const forbiddenCreate = await fetch(`${baseUrl}/api/v1/categories`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer user-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'Vehicles', slug: 'vehicles' }),
    });
    assert.equal(forbiddenCreate.status, 403);

    // Admin creates, updates, and deactivates category
    const adminCreate = await fetch(`${baseUrl}/api/v1/categories`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer admin-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'Vehicles', slug: 'vehicles', sortOrder: 2 }),
    });
    assert.equal(adminCreate.status, 201);
    const createdBody = (await adminCreate.json()) as {
      data: { id: string; slug: string };
    };

    const adminPatch = await fetch(
      `${baseUrl}/api/v1/categories/${createdBody.data.id}`,
      {
        method: 'PATCH',
        headers: {
          Authorization: 'Bearer admin-token',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: 'Cars & Vehicles' }),
      },
    );
    assert.equal(adminPatch.status, 200);

    const adminDelete = await fetch(
      `${baseUrl}/api/v1/categories/${createdBody.data.id}`,
      {
        method: 'DELETE',
        headers: { Authorization: 'Bearer admin-token' },
      },
    );
    assert.equal(adminDelete.status, 200);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
