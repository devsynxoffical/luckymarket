import { z } from 'zod';

export const updateUserSettingsSchema = z
  .object({
    language: z.enum(['en', 'ur']).optional(),
    themeMode: z.enum(['light', 'dark', 'system']).optional(),
    notificationsEnabled: z.boolean().optional(),
  })
  .strict();

export const updateMyProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(80, 'Name must be at most 80 characters')
      .optional(),
    phone: z
      .string()
      .trim()
      .min(7, 'Phone number is too short')
      .max(20, 'Phone number is too long')
      .optional()
      .nullable(),
    avatarUrl: z
      .string()
      .trim()
      .url('Avatar URL must be a valid URL')
      .max(500)
      .optional()
      .nullable(),
    settings: updateUserSettingsSchema.optional(),
  })
  .strict();

export type UpdateMyProfileInput = z.infer<typeof updateMyProfileSchema>;
