import { z } from 'zod';

export const syncAuthSchema = z.object({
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
});

export const logoutAuthSchema = z.object({
  deviceToken: z.string().trim().min(1).max(512).optional(),
});

export type SyncAuthInput = z.infer<typeof syncAuthSchema>;
export type LogoutAuthInput = z.infer<typeof logoutAuthSchema>;
