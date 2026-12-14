import { z } from 'zod';

export const createBannerSchema = z.object({
  title: z.string().trim().min(2).max(100),
  subtitle: z.string().trim().max(240).optional().nullable(),
  badgeText: z.string().trim().max(40).optional().nullable(),
  imageUrl: z.string().trim().url(),
  imagePublicId: z.string().trim().max(255).optional().nullable(),
  actionType: z.enum(['CATEGORY', 'LISTING', 'SHOP', 'URL', 'NONE']).default('NONE'),
  actionTarget: z.string().trim().max(300).optional().nullable(),
  backgroundColor: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/).default('#176B45'),
  sortOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
  startsAt: z.string().datetime().optional().nullable(),
  endsAt: z.string().datetime().optional().nullable(),
});

export const updateBannerSchema = createBannerSchema.partial();

export type CreateBannerInput = z.infer<typeof createBannerSchema>;
export type UpdateBannerInput = z.infer<typeof updateBannerSchema>;
