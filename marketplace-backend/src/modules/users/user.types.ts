import { RoleName, UserStatus } from '@prisma/client';

export interface UserSettingsDto {
  language: string;
  themeMode: string;
  notificationsEnabled: boolean;
}

export interface UserProfileDto {
  id: string;
  firebaseUid: string;
  name: string;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
  status: UserStatus;
  isVerified: boolean;
  roles: RoleName[];
  settings: UserSettingsDto;
  createdAt: string;
  updatedAt: string;
}

export interface UserWithRelations {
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
  roles: Array<{
    role: {
      name: RoleName;
    };
  }>;
  settings: {
    language: string;
    themeMode: string;
    notificationsEnabled: boolean;
  } | null;
}

export function toUserProfileDto(user: UserWithRelations): UserProfileDto {
  return {
    id: user.id,
    firebaseUid: user.firebaseUid,
    name: user.name,
    email: user.email,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    status: user.status,
    isVerified: user.isVerified,
    roles: user.roles.map((entry) => entry.role.name),
    settings: user.settings
      ? {
          language: user.settings.language,
          themeMode: user.settings.themeMode,
          notificationsEnabled: user.settings.notificationsEnabled,
        }
      : {
          language: 'en',
          themeMode: 'light',
          notificationsEnabled: true,
        },
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}
