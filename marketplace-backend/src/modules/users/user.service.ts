import crypto from 'node:crypto';
import { ListingStatus, PrismaClient, UserStatus } from '@prisma/client';
import { CloudinaryProvider } from '../../config/cloudinary';
import { FirebaseAuthProvider } from '../../config/firebase';
import { AppError } from '../../middleware/error_handler';
import { validateUploadedImageFile } from '../../middleware/upload.middleware';
import { UserProfileDto, toUserProfileDto } from './user.types';
import { UpdateMyProfileInput } from './user.validation';

const userProfileInclude = {
  roles: {
    include: {
      role: {
        select: { name: true },
      },
    },
  },
  settings: {
    select: {
      language: true,
      themeMode: true,
      notificationsEnabled: true,
    },
  },
} as const;

export class UserService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly firebaseAuth: FirebaseAuthProvider,
    private readonly cloudinary?: CloudinaryProvider,
  ) {}

  async getMyProfile(userId: string): Promise<UserProfileDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: userProfileInclude,
    });

    if (!user || user.status === UserStatus.DELETED || user.deletedAt) {
      throw new AppError(404, 'User profile not found');
    }

    return toUserProfileDto(user);
  }

  async updateMyProfile(
    userId: string,
    input: UpdateMyProfileInput,
  ): Promise<UserProfileDto> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true, status: true, deletedAt: true },
      });

      if (
        !existing ||
        existing.status === UserStatus.DELETED ||
        existing.deletedAt
      ) {
        throw new AppError(404, 'User profile not found');
      }

      if (input.settings) {
        await tx.userSetting.upsert({
          where: { userId },
          update: {
            ...(input.settings.language !== undefined
              ? { language: input.settings.language }
              : {}),
            ...(input.settings.themeMode !== undefined
              ? { themeMode: input.settings.themeMode }
              : {}),
            ...(input.settings.notificationsEnabled !== undefined
              ? { notificationsEnabled: input.settings.notificationsEnabled }
              : {}),
          },
          create: {
            userId,
            language: input.settings.language ?? 'en',
            themeMode: input.settings.themeMode ?? 'light',
            notificationsEnabled: input.settings.notificationsEnabled ?? true,
          },
        });
      }

      const updated = await tx.user.update({
        where: { id: userId },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.phone !== undefined ? { phone: input.phone } : {}),
          ...(input.avatarUrl !== undefined
            ? { avatarUrl: input.avatarUrl }
            : {}),
        },
        include: userProfileInclude,
      });

      return toUserProfileDto(updated);
    });
  }

  async deleteMyAccount(userId: string, firebaseUid: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true, status: true, deletedAt: true },
      });

      if (
        !existing ||
        existing.status === UserStatus.DELETED ||
        existing.deletedAt
      ) {
        throw new AppError(404, 'User account not found');
      }

      await tx.user.update({
        where: { id: userId },
        data: {
          status: UserStatus.DELETED,
          deletedAt: new Date(),
          email: null,
          phone: null,
          avatarUrl: null,
        },
      });

      await tx.deviceToken.deleteMany({
        where: { userId },
      });

      await tx.listing.updateMany({
        where: {
          sellerId: userId,
          status: { in: [ListingStatus.PENDING, ListingStatus.APPROVED] },
        },
        data: {
          status: ListingStatus.PAUSED,
        },
      });

      if (tx.shop && typeof tx.shop.updateMany === 'function') {
        await tx.shop.updateMany({
          where: { ownerId: userId },
          data: {
            isTemporarilyDeactivated: true,
            deactivatedAt: new Date(),
          },
        });
      }
    });

    await this.firebaseAuth.deleteUser(firebaseUid);
  }

  async uploadAvatar(
    userId: string,
    file: Express.Multer.File | undefined,
  ): Promise<UserProfileDto> {
    if (!this.cloudinary) {
      throw new AppError(503, 'Cloudinary service is not available');
    }
    if (!file) {
      throw new AppError(400, 'Avatar image file is required');
    }
    validateUploadedImageFile(file);

    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        status: true,
        deletedAt: true,
        avatarPublicId: true,
      },
    });

    if (
      !existing ||
      existing.status === UserStatus.DELETED ||
      existing.deletedAt
    ) {
      throw new AppError(404, 'User profile not found');
    }

    const uploaded = await this.cloudinary.uploadImage(file.buffer, {
      folder: `lakki-market/avatars/${userId}`,
      publicId: crypto.randomUUID(),
    });

    try {
      const updated = await this.prisma.user.update({
        where: { id: userId },
        data: {
          avatarUrl: uploaded.url,
          avatarPublicId: uploaded.publicId,
        },
        include: userProfileInclude,
      });

      if (
        existing.avatarPublicId &&
        existing.avatarPublicId !== uploaded.publicId
      ) {
        try {
          await this.cloudinary.deleteImage(existing.avatarPublicId);
        } catch {
          // Old avatar cleanup failure should not break successful replacement.
        }
      }

      return toUserProfileDto(updated);
    } catch (err) {
      try {
        await this.cloudinary.deleteImage(uploaded.publicId);
      } catch {
        // Ignore rollback failure.
      }
      throw err;
    }
  }

  async deleteAvatar(userId: string): Promise<UserProfileDto> {
    if (!this.cloudinary) {
      throw new AppError(503, 'Cloudinary service is not available');
    }

    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        status: true,
        deletedAt: true,
        avatarPublicId: true,
      },
    });

    if (
      !existing ||
      existing.status === UserStatus.DELETED ||
      existing.deletedAt
    ) {
      throw new AppError(404, 'User profile not found');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        avatarUrl: null,
        avatarPublicId: null,
      },
      include: userProfileInclude,
    });

    if (existing.avatarPublicId) {
      try {
        await this.cloudinary.deleteImage(existing.avatarPublicId);
      } catch {
        // DB record already cleared; ignore Cloudinary cleanup error.
      }
    }

    return toUserProfileDto(updated);
  }
}
