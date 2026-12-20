import { Prisma, PrismaClient } from '@prisma/client';
import { AppError } from '../../middleware/error_handler';
import { UpsertAppSettingInput } from './setting.validation';

const PUBLIC_SETTING_KEYS = [
  'listing_moderation',
  'owner_support',
  'payment_instructions',
  'payment_config',
  'monetization_config',
  'media_config',
  'legal_content',
  'tutorials_content',
  'app_control',
];

const keyRegex = /^[a-z0-9_]{2,64}$/;

export class SettingService {
  constructor(private readonly prisma: PrismaClient) {}

  async getPublicSettings() {
    const rows = await this.prisma.appSetting.findMany({
      where: { key: { in: PUBLIC_SETTING_KEYS } },
      select: { key: true, value: true, updatedAt: true },
    });

    const mapped: Record<string, unknown> = {};
    for (const row of rows) {
      mapped[row.key] = row.value;
    }
    return mapped;
  }

  async listAllSettings() {
    return this.prisma.appSetting.findMany({
      orderBy: { key: 'asc' },
    });
  }

  async upsertSetting(
    key: string,
    adminId: string,
    input: UpsertAppSettingInput,
  ) {
    if (!keyRegex.test(key)) {
      throw new AppError(
        400,
        'Setting key must be lowercase alphanumeric with underscores (2-64 chars)',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.appSetting.upsert({
        where: { key },
        update: {
          value: input.value as Prisma.InputJsonValue,
          ...(input.description !== undefined
            ? { description: input.description }
            : {}),
          updatedById: adminId,
        },
        create: {
          key,
          value: input.value as Prisma.InputJsonValue,
          description: input.description ?? null,
          updatedById: adminId,
        },
      });

      await tx.adminLog.create({
        data: {
          adminId,
          action: 'APP_SETTING_UPSERT',
          targetType: 'APP_SETTING',
          targetId: key,
          metadata: { value: input.value } as Prisma.InputJsonValue,
        },
      });

      return updated;
    });
  }
}
