import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import test from 'node:test';
import { PrismaClient, RoleName, UserStatus } from '@prisma/client';
import { createApp } from '../../src/app';
import { CloudinaryProvider } from '../../src/config/cloudinary';
import {
  DecodedFirebaseUser,
  FirebaseAuthProvider,
} from '../../src/config/firebase';
import { AppError } from '../../src/middleware/error_handler';

// Minimal valid image headers for magic-byte verification
const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const VALID_JPEG = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);
const VALID_MP4 = Buffer.from([
  0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32,
]);
const FAKE_IMAGE = Buffer.from('<html>not a real image</html>', 'utf8');

interface MockListingImage {
  id: string;
  listingId: string;
  url: string;
  publicId: string;
  sortOrder: number;
  isMain: boolean;
  createdAt: Date;
}

function createMediaMockPrisma() {
  const ownerId = 'aaaa1111-1111-4111-8111-111111111111';
  const otherId = 'bbbb2222-2222-4222-8222-222222222222';
  const listingId = 'cccc3333-3333-4333-8333-333333333333';

  const users = new Map<
    string,
    {
      id: string;
      firebaseUid: string;
      name: string;
      email: string;
      phone: null;
      avatarUrl: string | null;
      avatarPublicId: string | null;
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
      'fb-owner',
      {
        id: ownerId,
        firebaseUid: 'fb-owner',
        name: 'Owner',
        email: 'owner@lakkimarket.pk',
        phone: null,
        avatarUrl: null,
        avatarPublicId: null,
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
      'fb-other',
      {
        id: otherId,
        firebaseUid: 'fb-other',
        name: 'Other User',
        email: 'other@lakkimarket.pk',
        phone: null,
        avatarUrl: null,
        avatarPublicId: null,
        status: UserStatus.ACTIVE,
        isVerified: true,
        deletedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        roles: [{ role: { name: RoleName.USER } }],
        settings: { language: 'en', themeMode: 'light', notificationsEnabled: true },
      },
    ],
  ]);

  const listingImages: MockListingImage[] = [];
  let listingVideoUrl: string | null = null;
  let listingVideoPublicId: string | null = null;
  let failNextImageInsert = false;

  const client = {
    $transaction: async <T>(fn: (tx: typeof client) => Promise<T>) => fn(client),
    user: {
      findUnique: async ({
        where,
      }: {
        where: { id?: string; firebaseUid?: string };
      }) => {
        if (where.firebaseUid) {
          const found = users.get(where.firebaseUid);
          return found ? { ...found } : null;
        }
        if (where.id) {
          const found = Array.from(users.values()).find(
            (u) => u.id === where.id,
          );
          return found ? { ...found } : null;
        }
        return null;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { avatarUrl?: string | null; avatarPublicId?: string | null };
      }) => {
        const user = Array.from(users.values()).find((u) => u.id === where.id);
        if (!user) throw new Error('User not found');
        if (data.avatarUrl !== undefined) user.avatarUrl = data.avatarUrl;
        if (data.avatarPublicId !== undefined) {
          user.avatarPublicId = data.avatarPublicId;
        }
        user.updatedAt = new Date();
        return user;
      },
    },
    listing: {
      findUnique: async ({ where }: { where: { id: string } }) => {
        if (where.id !== listingId) return null;
        return {
          id: listingId,
          sellerId: ownerId,
          deletedAt: null,
          videoUrl: listingVideoUrl,
          videoPublicId: listingVideoPublicId,
          images: listingImages
            .filter((img) => img.listingId === listingId)
            .sort((a, b) => a.sortOrder - b.sortOrder),
        };
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { videoUrl?: string | null; videoPublicId?: string | null };
      }) => {
        if (where.id !== listingId) throw new Error('Listing not found');
        if (data.videoUrl !== undefined) listingVideoUrl = data.videoUrl;
        if (data.videoPublicId !== undefined) {
          listingVideoPublicId = data.videoPublicId;
        }
        return {
          id: listingId,
          videoUrl: listingVideoUrl,
          videoPublicId: listingVideoPublicId,
        };
      },
    },
    listingImage: {
      create: async ({
        data,
      }: {
        data: Omit<MockListingImage, 'id' | 'createdAt'>;
      }) => {
        if (failNextImageInsert) {
          failNextImageInsert = false;
          throw new Error('Simulated DB write failure');
        }
        const row: MockListingImage = {
          id: crypto.randomUUID(),
          createdAt: new Date(),
          ...data,
        };
        listingImages.push(row);
        return row;
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { listingId: string };
        data: { isMain: boolean };
      }) => {
        for (const img of listingImages) {
          if (img.listingId === where.listingId) {
            img.isMain = data.isMain;
          }
        }
        return { count: listingImages.length };
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { sortOrder?: number; isMain?: boolean };
      }) => {
        const img = listingImages.find((i) => i.id === where.id);
        if (!img) throw new Error('Image not found');
        if (data.sortOrder !== undefined) img.sortOrder = data.sortOrder;
        if (data.isMain !== undefined) img.isMain = data.isMain;
        return img;
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const idx = listingImages.findIndex((i) => i.id === where.id);
        if (idx !== -1) listingImages.splice(idx, 1);
      },
    },
  };

  return {
    prisma: client as unknown as PrismaClient,
    listingId,
    listingImages,
    setFailNextImageInsert: (val: boolean) => {
      failNextImageInsert = val;
    },
  };
}

function createMockCloudinary() {
  const uploadedPublicIds: string[] = [];
  const deletedPublicIds: string[] = [];
  let failOnUploadCallNumber: number | null = null;
  let uploadCount = 0;

  const provider: CloudinaryProvider = {
    isConfigured: () => true,
    uploadImage: async (_buffer, options) => {
      uploadCount += 1;
      if (
        failOnUploadCallNumber !== null &&
        uploadCount === failOnUploadCallNumber
      ) {
        failOnUploadCallNumber = null;
        throw new AppError(502, 'Simulated Cloudinary outage');
      }
      const fullId = `${options.folder}/${options.publicId}`;
      uploadedPublicIds.push(fullId);
      return {
        url: `https://res.cloudinary.com/demo/image/upload/${fullId}.webp`,
        publicId: fullId,
      };
    },
    deleteImage: async (publicId) => {
      deletedPublicIds.push(publicId);
    },
    uploadVideo: async (_buffer, options) => {
      const fullId = `${options.folder}/${options.publicId}`;
      uploadedPublicIds.push(fullId);
      return {
        url: `https://res.cloudinary.com/demo/video/upload/${fullId}.mp4`,
        publicId: fullId,
      };
    },
    deleteVideo: async (publicId) => {
      deletedPublicIds.push(publicId);
    },
  };

  return {
    provider,
    uploadedPublicIds,
    deletedPublicIds,
    failAtCall: (callNum: number) => {
      uploadCount = 0;
      failOnUploadCallNumber = callNum;
    },
  };
}

const mockFirebaseAuth: FirebaseAuthProvider = {
  isConfigured: () => true,
  verifyIdToken: async (token: string): Promise<DecodedFirebaseUser> => {
    if (token === 'owner-token') {
      return {
        uid: 'fb-owner',
        email: 'owner@lakkimarket.pk',
        emailVerified: true,
        name: 'Owner',
        picture: null,
        phoneNumber: null,
        signInProvider: 'password',
      };
    }
    if (token === 'other-token') {
      return {
        uid: 'fb-other',
        email: 'other@lakkimarket.pk',
        emailVerified: true,
        name: 'Other User',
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

test('Phase 5: Listing image upload, limits, validation, reorder, delete, avatar & failure rollback', async () => {
  const mockDb = createMediaMockPrisma();
  const mockCloud = createMockCloudinary();
  const app = createApp({
    prisma: mockDb.prisma,
    firebaseAuth: mockFirebaseAuth,
    cloudinary: mockCloud.provider,
  });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));

  try {
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const baseUrl = `http://127.0.0.1:${address.port}`;

    // 1. Upload without auth -> 401
    const unauthForm = new FormData();
    unauthForm.append(
      'images',
      new Blob([VALID_PNG], { type: 'image/png' }),
      'a.png',
    );
    const unauthRes = await fetch(
      `${baseUrl}/api/v1/listings/${mockDb.listingId}/images`,
      { method: 'POST', body: unauthForm },
    );
    assert.equal(unauthRes.status, 401);

    // 2. Upload by non-owner -> 403
    const nonOwnerForm = new FormData();
    nonOwnerForm.append(
      'images',
      new Blob([VALID_PNG], { type: 'image/png' }),
      'a.png',
    );
    const nonOwnerRes = await fetch(
      `${baseUrl}/api/v1/listings/${mockDb.listingId}/images`,
      {
        method: 'POST',
        headers: { Authorization: 'Bearer other-token' },
        body: nonOwnerForm,
      },
    );
    assert.equal(nonOwnerRes.status, 403);

    // 3. Invalid MIME / spoofed file signature -> 400
    const spoofForm = new FormData();
    spoofForm.append(
      'images',
      new Blob([FAKE_IMAGE], { type: 'image/jpeg' }),
      'spoof.jpg',
    );
    const spoofRes = await fetch(
      `${baseUrl}/api/v1/listings/${mockDb.listingId}/images`,
      {
        method: 'POST',
        headers: { Authorization: 'Bearer owner-token' },
        body: spoofForm,
      },
    );
    assert.equal(spoofRes.status, 400);

    // 4. Oversized file (>5MB) -> 413
    const hugeBuffer = Buffer.alloc(5 * 1024 * 1024 + 64, 0xff);
    hugeBuffer[0] = 0xff;
    hugeBuffer[1] = 0xd8;
    hugeBuffer[2] = 0xff;
    const oversizedForm = new FormData();
    oversizedForm.append(
      'images',
      new Blob([hugeBuffer], { type: 'image/jpeg' }),
      'big.jpg',
    );
    const oversizedRes = await fetch(
      `${baseUrl}/api/v1/listings/${mockDb.listingId}/images`,
      {
        method: 'POST',
        headers: { Authorization: 'Bearer owner-token' },
        body: oversizedForm,
      },
    );
    assert.equal(oversizedRes.status, 413);

    // 5. Valid upload of 2 images with mainIndex=1
    const validForm = new FormData();
    validForm.append(
      'images',
      new Blob([VALID_PNG], { type: 'image/png' }),
      'one.png',
    );
    validForm.append(
      'images',
      new Blob([VALID_JPEG], { type: 'image/jpeg' }),
      'two.jpg',
    );
    validForm.append('mainIndex', '1');
    const uploadRes = await fetch(
      `${baseUrl}/api/v1/listings/${mockDb.listingId}/images`,
      {
        method: 'POST',
        headers: { Authorization: 'Bearer owner-token' },
        body: validForm,
      },
    );
    assert.equal(uploadRes.status, 201);
    const uploadBody = (await uploadRes.json()) as {
      data: Array<{ id: string; isMain: boolean; sortOrder: number }>;
    };
    assert.equal(uploadBody.data.length, 2);
    assert.equal(uploadBody.data[0].isMain, false);
    assert.equal(uploadBody.data[1].isMain, true);

    const img1Id = uploadBody.data[0].id;
    const img2Id = uploadBody.data[1].id;

    // 6. Reorder images and switch main image to img1Id
    const reorderRes = await fetch(
      `${baseUrl}/api/v1/listings/${mockDb.listingId}/images/reorder`,
      {
        method: 'PATCH',
        headers: {
          Authorization: 'Bearer owner-token',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          imageIds: [img2Id, img1Id],
          mainImageId: img1Id,
        }),
      },
    );
    assert.equal(reorderRes.status, 200);
    const reorderBody = (await reorderRes.json()) as {
      data: Array<{ id: string; isMain: boolean; sortOrder: number }>;
    };
    assert.equal(reorderBody.data[0].id, img2Id);
    assert.equal(reorderBody.data[0].sortOrder, 0);
    assert.equal(reorderBody.data[0].isMain, false);
    assert.equal(reorderBody.data[1].id, img1Id);
    assert.equal(reorderBody.data[1].isMain, true);

    // 7. Max 15 images check (already 2, uploading 14 more = 16 -> 400)
    const tooManyForm = new FormData();
    for (let i = 0; i < 14; i++) {
      tooManyForm.append(
        'images',
        new Blob([VALID_PNG], { type: 'image/png' }),
        `extra_${i}.png`,
      );
    }
    const tooManyRes = await fetch(
      `${baseUrl}/api/v1/listings/${mockDb.listingId}/images`,
      {
        method: 'POST',
        headers: { Authorization: 'Bearer owner-token' },
        body: tooManyForm,
      },
    );
    assert.equal(tooManyRes.status, 400);

    // 8. Delete main image -> promotes remaining image and deletes from Cloudinary
    const delImgRes = await fetch(
      `${baseUrl}/api/v1/listings/${mockDb.listingId}/images/${img1Id}`,
      {
        method: 'DELETE',
        headers: { Authorization: 'Bearer owner-token' },
      },
    );
    assert.equal(delImgRes.status, 200);
    assert.equal(mockDb.listingImages.length, 1);
    assert.equal(mockDb.listingImages[0].isMain, true);
    assert.equal(mockCloud.deletedPublicIds.length, 1);

    // 9. Cloudinary mid-batch failure rolls back earlier uploaded asset
    mockCloud.failAtCall(2);
    const failCloudForm = new FormData();
    failCloudForm.append(
      'images',
      new Blob([VALID_PNG], { type: 'image/png' }),
      'first.png',
    );
    failCloudForm.append(
      'images',
      new Blob([VALID_JPEG], { type: 'image/jpeg' }),
      'second.jpg',
    );
    const deletedBeforeCloudFail = mockCloud.deletedPublicIds.length;
    const failCloudRes = await fetch(
      `${baseUrl}/api/v1/listings/${mockDb.listingId}/images`,
      {
        method: 'POST',
        headers: { Authorization: 'Bearer owner-token' },
        body: failCloudForm,
      },
    );
    assert.equal(failCloudRes.status, 502);
    assert.equal(mockCloud.deletedPublicIds.length, deletedBeforeCloudFail + 1);

    // 10. DB failure after Cloudinary upload cleans up uploaded Cloudinary asset
    mockDb.setFailNextImageInsert(true);
    const failDbForm = new FormData();
    failDbForm.append(
      'images',
      new Blob([VALID_PNG], { type: 'image/png' }),
      'db_fail.png',
    );
    const deletedBeforeDbFail = mockCloud.deletedPublicIds.length;
    const failDbRes = await fetch(
      `${baseUrl}/api/v1/listings/${mockDb.listingId}/images`,
      {
        method: 'POST',
        headers: { Authorization: 'Bearer owner-token' },
        body: failDbForm,
      },
    );
    assert.equal(failDbRes.status, 500);
    assert.equal(mockCloud.deletedPublicIds.length, deletedBeforeDbFail + 1);

    // 11. Avatar upload, replacement (deletes old avatar), and deletion
    const avatarForm1 = new FormData();
    avatarForm1.append(
      'avatar',
      new Blob([VALID_JPEG], { type: 'image/jpeg' }),
      'avatar1.jpg',
    );
    const avatarRes1 = await fetch(`${baseUrl}/api/v1/users/me/avatar`, {
      method: 'POST',
      headers: { Authorization: 'Bearer owner-token' },
      body: avatarForm1,
    });
    assert.equal(avatarRes1.status, 200);
    const avatarBody1 = (await avatarRes1.json()) as {
      data: { avatarUrl: string | null };
    };
    assert.ok(avatarBody1.data.avatarUrl);

    const deletedBeforeReplace = mockCloud.deletedPublicIds.length;
    const avatarForm2 = new FormData();
    avatarForm2.append(
      'avatar',
      new Blob([VALID_PNG], { type: 'image/png' }),
      'avatar2.png',
    );
    const avatarRes2 = await fetch(`${baseUrl}/api/v1/users/me/avatar`, {
      method: 'POST',
      headers: { Authorization: 'Bearer owner-token' },
      body: avatarForm2,
    });
    assert.equal(avatarRes2.status, 200);
    assert.equal(mockCloud.deletedPublicIds.length, deletedBeforeReplace + 1);

    const avatarDelRes = await fetch(`${baseUrl}/api/v1/users/me/avatar`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer owner-token' },
    });
    assert.equal(avatarDelRes.status, 200);
    const avatarDelBody = (await avatarDelRes.json()) as {
      data: { avatarUrl: string | null };
    };
    assert.equal(avatarDelBody.data.avatarUrl, null);
    assert.equal(mockCloud.deletedPublicIds.length, deletedBeforeReplace + 2);

    // 12. Listing video upload (2-min max), duration > 120s rejection, and deletion
    const tooLongVideoForm = new FormData();
    tooLongVideoForm.append(
      'video',
      new Blob([VALID_MP4], { type: 'video/mp4' }),
      'long.mp4',
    );
    tooLongVideoForm.append('durationSeconds', '150');
    const tooLongRes = await fetch(
      `${baseUrl}/api/v1/listings/${mockDb.listingId}/video`,
      {
        method: 'POST',
        headers: { Authorization: 'Bearer owner-token' },
        body: tooLongVideoForm,
      },
    );
    assert.equal(tooLongRes.status, 400);

    const validVideoForm = new FormData();
    validVideoForm.append(
      'video',
      new Blob([VALID_MP4], { type: 'video/mp4' }),
      'demo.mp4',
    );
    validVideoForm.append('durationSeconds', '90');
    const videoUploadRes = await fetch(
      `${baseUrl}/api/v1/listings/${mockDb.listingId}/video`,
      {
        method: 'POST',
        headers: { Authorization: 'Bearer owner-token' },
        body: validVideoForm,
      },
    );
    assert.equal(videoUploadRes.status, 201);
    const videoBody = (await videoUploadRes.json()) as {
      data: { videoUrl: string | null };
    };
    assert.ok(videoBody.data.videoUrl?.endsWith('.mp4'));

    const videoDelRes = await fetch(
      `${baseUrl}/api/v1/listings/${mockDb.listingId}/video`,
      {
        method: 'DELETE',
        headers: { Authorization: 'Bearer owner-token' },
      },
    );
    assert.equal(videoDelRes.status, 200);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
