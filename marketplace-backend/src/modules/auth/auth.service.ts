import { PrismaClient, RoleName } from '@prisma/client';
import {
  DecodedFirebaseUser,
  FirebaseAuthProvider,
} from '../../config/firebase';
import { AppError } from '../../middleware/error_handler';
import { assertActiveUserStatus } from '../../middleware/auth.middleware';
import { UserProfileDto, toUserProfileDto } from '../users/user.types';
import { LogoutAuthInput, SyncAuthInput } from './auth.validation';

export interface SyncUserResult {
  user: UserProfileDto;
  isNewUser: boolean;
}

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

function resolveInitialName(
  inputName: string | undefined,
  firebaseUser: DecodedFirebaseUser,
): string {
  if (inputName && inputName.trim().length > 0) {
    return inputName.trim();
  }
  if (firebaseUser.name && firebaseUser.name.trim().length > 0) {
    return firebaseUser.name.trim();
  }
  if (firebaseUser.email && firebaseUser.email.includes('@')) {
    return firebaseUser.email.split('@')[0] || 'Lakki Market User';
  }
  return 'Lakki Market User';
}

export class AuthService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly firebaseAuth: FirebaseAuthProvider,
  ) {}

  async syncFirebaseUser(
    firebaseUser: DecodedFirebaseUser,
    input: SyncAuthInput,
  ): Promise<SyncUserResult> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({
        where: { firebaseUid: firebaseUser.uid },
        include: userProfileInclude,
      });

      const defaultRole = await tx.role.upsert({
        where: { name: RoleName.USER },
        update: {},
        create: {
          name: RoleName.USER,
          description: 'Standard marketplace buyer and seller',
        },
      });

      if (existing) {
        assertActiveUserStatus(existing.status, existing.deletedAt);

        let emailToSet = existing.email;
        if (firebaseUser.email && firebaseUser.email !== existing.email) {
          const emailOwner = await tx.user.findUnique({
            where: { email: firebaseUser.email },
            select: { id: true },
          });
          if (emailOwner && emailOwner.id !== existing.id) {
            throw new AppError(
              409,
              'Email address is already linked to another account',
            );
          }
          emailToSet = firebaseUser.email;
        }

        const hasDefaultRole = existing.roles.length > 0;
        if (!hasDefaultRole) {
          await tx.userRole.create({
            data: {
              userId: existing.id,
              roleId: defaultRole.id,
            },
          });
        }

        if (!existing.settings) {
          await tx.userSetting.create({
            data: { userId: existing.id },
          });
        }

        const updated = await tx.user.update({
          where: { id: existing.id },
          data: {
            email: emailToSet,
            isVerified: existing.isVerified || firebaseUser.emailVerified,
            ...(input.name ? { name: input.name } : {}),
            ...(input.phone !== undefined ? { phone: input.phone } : {}),
            ...(input.avatarUrl !== undefined
              ? { avatarUrl: input.avatarUrl }
              : {}),
          },
          include: userProfileInclude,
        });

        return {
          user: toUserProfileDto(updated),
          isNewUser: false,
        };
      }

      if (firebaseUser.email) {
        const emailOwner = await tx.user.findUnique({
          where: { email: firebaseUser.email },
          select: { id: true, firebaseUid: true },
        });
        if (emailOwner && emailOwner.firebaseUid !== firebaseUser.uid) {
          throw new AppError(
            409,
            'Email address is already registered with another Firebase account',
          );
        }
      }

      const created = await tx.user.create({
        data: {
          firebaseUid: firebaseUser.uid,
          name: resolveInitialName(input.name, firebaseUser),
          email: firebaseUser.email,
          phone: input.phone ?? firebaseUser.phoneNumber ?? null,
          avatarUrl: input.avatarUrl ?? firebaseUser.picture ?? null,
          isVerified: firebaseUser.emailVerified,
          roles: {
            create: {
              roleId: defaultRole.id,
            },
          },
          settings: {
            create: {
              language: 'en',
              themeMode: 'light',
              notificationsEnabled: true,
            },
          },
        },
        include: userProfileInclude,
      });

      return {
        user: toUserProfileDto(created),
        isNewUser: true,
      };
    });
  }

  async logout(
    firebaseUid: string,
    userId: string,
    input: LogoutAuthInput,
  ): Promise<void> {
    await this.firebaseAuth.revokeRefreshTokens(firebaseUid);
    if (input.deviceToken) {
      await this.prisma.deviceToken.deleteMany({
        where: {
          userId,
          token: input.deviceToken,
        },
      });
    }
  }
}
