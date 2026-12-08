import { z } from 'zod';

export const registerDeviceTokenSchema = z
  .object({
    token: z.string().trim().min(10, 'Invalid FCM token').max(512),
    platform: z.enum(['android', 'ios', 'web']).optional().default('android'),
  })
  .strict();

export const removeDeviceTokenSchema = z
  .object({
    token: z.string().trim().min(10, 'Invalid FCM token').max(512),
  })
  .strict();

export const listNotificationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

export type RegisterDeviceTokenInput = z.infer<
  typeof registerDeviceTokenSchema
>;
export type RemoveDeviceTokenInput = z.infer<typeof removeDeviceTokenSchema>;
export type ListNotificationsQuery = z.infer<
  typeof listNotificationsQuerySchema
>;
