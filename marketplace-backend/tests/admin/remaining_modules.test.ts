import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import test from 'node:test';
import {
  ListingStatus,
  PaymentStatus,
  Prisma,
  PrismaClient,
  ReportReason,
  ReportStatus,
  RoleName,
  UserStatus,
} from '@prisma/client';
import { createApp } from '../../src/app';
import {
  DecodedFirebaseUser,
  FirebaseAuthProvider,
} from '../../src/config/firebase';
import { AppError } from '../../src/middleware/error_handler';

function createRemainingModulesMockPrisma() {
  const userId = 'aaaa1111-1111-4111-8111-111111111111';
  const sellerId = 'bbbb2222-2222-4222-8222-222222222222';
  const adminId = 'cccc3333-3333-4333-8333-333333333333';
  const superAdminId = 'dddd4444-4444-4444-8444-444444444444';
  const listingId = 'eeee5555-5555-4555-8555-555555555555';
  const listingReportId = 'ffff6666-6666-4666-8666-666666666666';

  const makeUser = (
    id: string,
    firebaseUid: string,
    name: string,
    email: string,
    roleNames: RoleName[],
  ) => ({
    id,
    firebaseUid,
    name,
    email,
    phone: null,
    avatarUrl: null,
    status: UserStatus.ACTIVE,
    isVerified: true,
    deletedAt: null as Date | null,
    createdAt: new Date(),
    updatedAt: new Date(),
    roles: roleNames.map((name) => ({ role: { name } })),
    settings: { language: 'en', themeMode: 'light', notificationsEnabled: true },
  });

  const users = [
    makeUser(userId, 'fb-user', 'Buyer User', 'buyer@lakkimarket.pk', [RoleName.USER]),
    makeUser(sellerId, 'fb-seller', 'Seller User', 'seller@lakkimarket.pk', [RoleName.USER]),
    makeUser(adminId, 'fb-admin', 'Admin User', 'admin@lakkimarket.pk', [RoleName.ADMIN]),
    makeUser(superAdminId, 'fb-super', 'Super Admin', 'super@lakkimarket.pk', [RoleName.SUPER_ADMIN]),
  ];

  const listings = [
    {
      id: listingId,
      sellerId,
      title: 'Honda CD 70 2023',
      description: 'Clean condition',
      price: new Prisma.Decimal(135000),
      status: ListingStatus.PENDING,
      isFeatured: false,
      expiresAt: null as Date | null,
      deletedAt: null as Date | null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  const packages: Array<{
    id: string;
    name: string;
    description: string | null;
    price: Prisma.Decimal;
    durationDays: number;
    maxListings: number;
    isFeatured: boolean;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
  }> = [];

  const payments: Array<{
    id: string;
    userId: string;
    packageId: string | null;
    listingId: string | null;
    amount: Prisma.Decimal;
    currency: string;
    status: PaymentStatus;
    referenceCode: string | null;
    proofUrl: string | null;
    verifiedById: string | null;
    verifiedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }> = [];

  const reviews: Array<{
    id: string;
    reviewerId: string;
    revieweeId: string;
    listingId: string | null;
    rating: number;
    comment: string | null;
    createdAt: Date;
    updatedAt: Date;
  }> = [];

  const appSettings: Array<{
    id: string;
    key: string;
    value: unknown;
    description: string | null;
    updatedById: string | null;
    updatedAt: Date;
  }> = [
    {
      id: crypto.randomUUID(),
      key: 'owner_support',
      value: { phone: '+92 345 2652908' },
      description: 'Owner support contact',
      updatedById: null,
      updatedAt: new Date(),
    },
  ];

  const listingReports = [
    {
      id: listingReportId,
      reporterId: userId,
      listingId,
      reason: ReportReason.SPAM,
      details: 'Duplicate ad',
      status: ReportStatus.OPEN,
      resolvedById: null as string | null,
      resolutionNote: null as string | null,
      resolvedAt: null as Date | null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  const adminLogs: Array<Record<string, unknown>> = [];
  const moderationHistory: Array<Record<string, unknown>> = [];
  const notifications: Array<Record<string, unknown>> = [];

  const client = {
    $transaction: async <T>(fn: (tx: typeof client) => Promise<T>) => fn(client),
    user: {
      findUnique: async ({
        where,
      }: {
        where: { id?: string; firebaseUid?: string };
      }) => {
        const found = users.find((u) =>
          where.firebaseUid ? u.firebaseUid === where.firebaseUid : u.id === where.id,
        );
        return found ? { ...found } : null;
      },
      findMany: async () => users,
      count: async () => users.length,
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { status?: UserStatus };
      }) => {
        const u = users.find((x) => x.id === where.id)!;
        if (data.status) u.status = data.status;
        return { ...u };
      },
    },
    role: {
      upsert: async ({ where }: { where: { name: RoleName } }) => ({
        id: crypto.randomUUID(),
        name: where.name,
      }),
    },
    userRole: {
      deleteMany: async ({ where }: { where: { userId: string } }) => {
        const u = users.find((x) => x.id === where.userId)!;
        u.roles = [];
        return { count: 1 };
      },
      create: async () => ({}),
    },
    package: {
      findMany: async ({ where }: { where?: { isActive?: boolean } }) =>
        packages.filter((p) =>
          where?.isActive !== undefined ? p.isActive === where.isActive : true,
        ),
      findUnique: async ({
        where,
      }: {
        where: { id?: string; name?: string };
      }) =>
        packages.find((p) =>
          where.id ? p.id === where.id : p.name === where.name,
        ) ?? null,
      findFirst: async ({
        where,
      }: {
        where: { id: string; isActive?: boolean };
      }) =>
        packages.find(
          (p) =>
            p.id === where.id &&
            (where.isActive === undefined || p.isActive === where.isActive),
        ) ?? null,
      create: async ({ data }: { data: Omit<(typeof packages)[0], 'id' | 'createdAt' | 'updatedAt'> }) => {
        const row = {
          id: crypto.randomUUID(),
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        packages.push(row);
        return row;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<(typeof packages)[0]>;
      }) => {
        const pkg = packages.find((p) => p.id === where.id)!;
        Object.assign(pkg, data, { updatedAt: new Date() });
        return pkg;
      },
    },
    listing: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        listings.find((l) => l.id === where.id) ?? null,
      findMany: async () => listings,
      count: async ({ where }: { where?: { status?: ListingStatus } }) =>
        listings.filter((l) =>
          where?.status ? l.status === where.status : true,
        ).length,
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<(typeof listings)[0]>;
      }) => {
        const l = listings.find((x) => x.id === where.id)!;
        Object.assign(l, data, { updatedAt: new Date() });
        return l;
      },
    },
    payment: {
      findFirst: async ({
        where,
      }: {
        where?: {
          referenceCode?: { equals?: string };
          receiptHash?: string;
        };
      }) => {
        if (where?.referenceCode?.equals) {
          const target = where.referenceCode.equals.toLowerCase();
          return (
            payments.find(
              (p) => (p.referenceCode ?? '').toLowerCase() === target,
            ) ?? null
          );
        }
        if (where?.receiptHash) {
          return (
            payments.find(
              (p) =>
                (p as unknown as { receiptHash?: string | null }).receiptHash ===
                where.receiptHash,
            ) ?? null
          );
        }
        return null;
      },
      findFirst: async ({
        where,
      }: {
        where?: {
          referenceCode?: { equals?: string };
          receiptHash?: string;
        };
      }) => {
        if (where?.referenceCode?.equals) {
          const needle = where.referenceCode.equals.toLowerCase();
          return (
            payments.find(
              (p) => (p.referenceCode ?? '').toLowerCase() === needle,
            ) ?? null
          );
        }
        if (where?.receiptHash) {
          return (
            payments.find(
              (p) => (p as { receiptHash?: string | null }).receiptHash === where.receiptHash,
            ) ?? null
          );
        }
        return null;
      },
      create: async ({ data }: { data: Omit<(typeof payments)[0], 'id' | 'verifiedById' | 'verifiedAt' | 'createdAt' | 'updatedAt'> }) => {
        const row = {
          id: crypto.randomUUID(),
          verifiedById: null,
          verifiedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        payments.push(row);
        return {
          ...row,
          package: packages.find((p) => p.id === row.packageId) ?? null,
          listing: listings.find((l) => l.id === row.listingId) ?? null,
        };
      },
      findMany: async ({ where }: { where?: { userId?: string; status?: PaymentStatus } }) =>
        payments
          .filter(
            (p) =>
              (!where?.userId || p.userId === where.userId) &&
              (!where?.status || p.status === where.status),
          )
          .map((p) => ({
            ...p,
            user: users.find((u) => u.id === p.userId)!,
            package: packages.find((pkg) => pkg.id === p.packageId) ?? null,
            listing: listings.find((l) => l.id === p.listingId) ?? null,
          })),
      count: async () => payments.length,
      findUnique: async ({ where }: { where: { id: string } }) => {
        const p = payments.find((x) => x.id === where.id);
        if (!p) return null;
        return {
          ...p,
          package: packages.find((pkg) => pkg.id === p.packageId) ?? null,
          listing: listings.find((l) => l.id === p.listingId) ?? null,
        };
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<(typeof payments)[0]>;
      }) => {
        const p = payments.find((x) => x.id === where.id)!;
        Object.assign(p, data, { updatedAt: new Date() });
        return p;
      },
    },
    review: {
      findFirst: async ({
        where,
      }: {
        where: { reviewerId: string; revieweeId: string; listingId: string | null };
      }) =>
        reviews.find(
          (r) =>
            r.reviewerId === where.reviewerId &&
            r.revieweeId === where.revieweeId &&
            r.listingId === where.listingId,
        ) ?? null,
      findUnique: async ({ where }: { where: { id: string } }) =>
        reviews.find((r) => r.id === where.id) ?? null,
      create: async ({ data }: { data: Omit<(typeof reviews)[0], 'id' | 'createdAt' | 'updatedAt'> }) => {
        const row = {
          id: crypto.randomUUID(),
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        reviews.push(row);
        return row;
      },
      findMany: async ({ where }: { where: { revieweeId: string } }) =>
        reviews.filter((r) => r.revieweeId === where.revieweeId),
      count: async ({ where }: { where: { revieweeId: string } }) =>
        reviews.filter((r) => r.revieweeId === where.revieweeId).length,
      aggregate: async ({ where }: { where: { revieweeId: string } }) => {
        const matching = reviews.filter((r) => r.revieweeId === where.revieweeId);
        const avg =
          matching.length === 0
            ? null
            : matching.reduce((s, r) => s + r.rating, 0) / matching.length;
        return { _avg: { rating: avg }, _count: { rating: matching.length } };
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<(typeof reviews)[0]>;
      }) => {
        const r = reviews.find((x) => x.id === where.id)!;
        Object.assign(r, data, { updatedAt: new Date() });
        return r;
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const idx = reviews.findIndex((r) => r.id === where.id);
        if (idx !== -1) reviews.splice(idx, 1);
      },
    },
    appSetting: {
      findMany: async ({
        where,
      }: {
        where?: { key?: { in: string[] } };
      }) =>
        appSettings.filter((s) =>
          where?.key?.in ? where.key.in.includes(s.key) : true,
        ),
      upsert: async ({
        where,
        update,
        create,
      }: {
        where: { key: string };
        update: Partial<(typeof appSettings)[0]>;
        create: Omit<(typeof appSettings)[0], 'id' | 'updatedAt'>;
      }) => {
        const existing = appSettings.find((s) => s.key === where.key);
        if (existing) {
          Object.assign(existing, update, { updatedAt: new Date() });
          return existing;
        }
        const created = {
          id: crypto.randomUUID(),
          updatedAt: new Date(),
          ...create,
        };
        appSettings.push(created);
        return created;
      },
    },
    listingReport: {
      findMany: async () => listingReports,
      findUnique: async ({ where }: { where: { id: string } }) =>
        listingReports.find((r) => r.id === where.id) ?? null,
      count: async () => listingReports.length,
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<(typeof listingReports)[0]>;
      }) => {
        const r = listingReports.find((x) => x.id === where.id)!;
        Object.assign(r, data, { updatedAt: new Date() });
        return r;
      },
    },
    userReport: {
      findMany: async () => [],
      count: async () => 0,
    },
    moderationHistory: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        moderationHistory.push(data);
        return data;
      },
    },
    notification: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        notifications.push(data);
        return data;
      },
    },
    adminLog: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: crypto.randomUUID(), createdAt: new Date(), ...data };
        adminLogs.push(row);
        return row;
      },
      findMany: async () => adminLogs,
      count: async () => adminLogs.length,
    },
  };

  return {
    prisma: client as unknown as PrismaClient,
    userId,
    sellerId,
    adminId,
    superAdminId,
    listingId,
    listingReportId,
    listings,
    adminLogs,
    moderationHistory,
    notifications,
  };
}

const mockFirebaseAuth: FirebaseAuthProvider = {
  isConfigured: () => true,
  verifyIdToken: async (token: string): Promise<DecodedFirebaseUser> => {
    const map: Record<string, DecodedFirebaseUser> = {
      'user-token': {
        uid: 'fb-user',
        email: 'buyer@lakkimarket.pk',
        emailVerified: true,
        name: 'Buyer User',
        picture: null,
        phoneNumber: null,
        signInProvider: 'password',
      },
      'seller-token': {
        uid: 'fb-seller',
        email: 'seller@lakkimarket.pk',
        emailVerified: true,
        name: 'Seller User',
        picture: null,
        phoneNumber: null,
        signInProvider: 'password',
      },
      'admin-token': {
        uid: 'fb-admin',
        email: 'admin@lakkimarket.pk',
        emailVerified: true,
        name: 'Admin User',
        picture: null,
        phoneNumber: null,
        signInProvider: 'password',
      },
      'super-token': {
        uid: 'fb-super',
        email: 'super@lakkimarket.pk',
        emailVerified: true,
        name: 'Super Admin',
        picture: null,
        phoneNumber: null,
        signInProvider: 'password',
      },
    };
    if (map[token]) return map[token];
    throw new AppError(401, 'Invalid token');
  },
  revokeRefreshTokens: async () => {},
  deleteUser: async () => {},
};

test('Remaining modules: Packages, Payments, Reviews, App Settings & Admin Moderation APIs', async () => {
  const mock = createRemainingModulesMockPrisma();
  const app = createApp({ prisma: mock.prisma, firebaseAuth: mockFirebaseAuth });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));

  try {
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const baseUrl = `http://127.0.0.1:${address.port}`;

    // 1. Packages: Admin creates featured package; non-admin gets 403
    const pkgForbidden = await fetch(`${baseUrl}/api/v1/packages`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer user-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'Featured 7 Days',
        price: 500,
        durationDays: 7,
        isFeatured: true,
      }),
    });
    assert.equal(pkgForbidden.status, 403);

    const pkgCreate = await fetch(`${baseUrl}/api/v1/packages`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer admin-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'Featured 7 Days',
        price: 500,
        durationDays: 7,
        isFeatured: true,
      }),
    });
    assert.equal(pkgCreate.status, 201);
    const pkgBody = (await pkgCreate.json()) as { data: { id: string } };
    const packageId = pkgBody.data.id;

    // 2. Payments: Seller submits payment (PENDING), webhook returns 503, Admin verifies & activates featured listing
    const payCreate = await fetch(`${baseUrl}/api/v1/payments`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer seller-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        packageId,
        listingId: mock.listingId,
        referenceCode: 'JAZZCASH-TXN-998877',
      }),
    });
    assert.equal(payCreate.status, 201);
    const payBody = (await payCreate.json()) as {
      data: { id: string; status: string; amount: number };
    };
    assert.equal(payBody.data.status, 'PENDING');
    assert.equal(payBody.data.amount, 500);

    const webhookRes = await fetch(`${baseUrl}/api/v1/payments/webhook`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
    assert.equal(webhookRes.status, 503);

    const verifyPayRes = await fetch(
      `${baseUrl}/api/v1/admin/payments/${payBody.data.id}`,
      {
        method: 'PATCH',
        headers: {
          Authorization: 'Bearer admin-token',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: 'VERIFIED', note: 'Receipt confirmed' }),
      },
    );
    assert.equal(verifyPayRes.status, 200);
    assert.equal(mock.listings[0].isFeatured, true);

    // 3. Reviews: self-review rejected (400), valid review created (201), duplicate rejected (409), average computed
    const selfReviewRes = await fetch(`${baseUrl}/api/v1/reviews`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer user-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ revieweeId: mock.userId, rating: 5 }),
    });
    assert.equal(selfReviewRes.status, 400);

    const reviewRes = await fetch(`${baseUrl}/api/v1/reviews`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer user-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        revieweeId: mock.sellerId,
        listingId: mock.listingId,
        rating: 5,
        comment: 'Great seller!',
      }),
    });
    assert.equal(reviewRes.status, 201);

    const dupReviewRes = await fetch(`${baseUrl}/api/v1/reviews`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer user-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        revieweeId: mock.sellerId,
        listingId: mock.listingId,
        rating: 4,
      }),
    });
    assert.equal(dupReviewRes.status, 409);

    const sellerReviewsRes = await fetch(
      `${baseUrl}/api/v1/reviews/users/${mock.sellerId}`,
    );
    assert.equal(sellerReviewsRes.status, 200);
    const sellerReviewsBody = (await sellerReviewsRes.json()) as {
      data: { summary: { averageRating: number; totalReviews: number } };
    };
    assert.equal(sellerReviewsBody.data.summary.averageRating, 5);
    assert.equal(sellerReviewsBody.data.summary.totalReviews, 1);

    // 4. App Settings: public read & admin upsert
    const publicSetRes = await fetch(`${baseUrl}/api/v1/settings/public`);
    assert.equal(publicSetRes.status, 200);

    const upsertSetRes = await fetch(
      `${baseUrl}/api/v1/settings/listing_moderation`,
      {
        method: 'PUT',
        headers: {
          Authorization: 'Bearer admin-token',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          value: { autoApprove: false, defaultExpiryDays: 30 },
          description: 'Require manual approval',
        }),
      },
    );
    assert.equal(upsertSetRes.status, 200);

    // 5. Admin Moderation, Reports, Role Assignment (SUPER_ADMIN only), and Audit Logs
    const modListingRes = await fetch(
      `${baseUrl}/api/v1/admin/listings/${mock.listingId}/moderate`,
      {
        method: 'PATCH',
        headers: {
          Authorization: 'Bearer admin-token',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: 'APPROVED' }),
      },
    );
    assert.equal(modListingRes.status, 200);
    assert.equal(mock.moderationHistory.length, 1);
    assert.equal(mock.notifications.length, 1);

    const resolveReportRes = await fetch(
      `${baseUrl}/api/v1/admin/reports/listings/${mock.listingReportId}`,
      {
        method: 'PATCH',
        headers: {
          Authorization: 'Bearer admin-token',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: 'RESOLVED', resolutionNote: 'Checked' }),
      },
    );
    assert.equal(resolveReportRes.status, 200);

    // Role update requires SUPER_ADMIN
    const roleForbidden = await fetch(
      `${baseUrl}/api/v1/admin/users/${mock.userId}/roles`,
      {
        method: 'PATCH',
        headers: {
          Authorization: 'Bearer admin-token',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ roles: ['MODERATOR'] }),
      },
    );
    assert.equal(roleForbidden.status, 403);

    const roleSuperAllowed = await fetch(
      `${baseUrl}/api/v1/admin/users/${mock.userId}/roles`,
      {
        method: 'PATCH',
        headers: {
          Authorization: 'Bearer super-token',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ roles: ['USER', 'MODERATOR'] }),
      },
    );
    assert.equal(roleSuperAllowed.status, 200);

    const dashboardRes = await fetch(`${baseUrl}/api/v1/admin/dashboard`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(dashboardRes.status, 200);

    const logsRes = await fetch(`${baseUrl}/api/v1/admin/logs`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(logsRes.status, 200);
    const logsBody = (await logsRes.json()) as {
      data: { pagination: { total: number } };
    };
    assert.ok(logsBody.data.pagination.total >= 4);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
