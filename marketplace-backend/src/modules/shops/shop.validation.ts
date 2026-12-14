import { ListingCondition, ShopApprovalStatus } from '@prisma/client';
import { z } from 'zod';

export const createShopSchema = z.object({
  name: z.string().trim().min(3).max(100),
  category: z.string().trim().min(2).max(50),
  city: z.string().trim().min(2).max(80),
  address: z.string().trim().max(200).optional(),
  description: z.string().trim().min(8).max(400),
  contactPhone: z.string().trim().min(7).max(25),
  logoUrl: z.string().trim().url().optional(),
  coverUrl: z.string().trim().url().optional(),
});

export const updateShopSchema = createShopSchema.partial();

export const createShopProductSchema = z.object({
  title: z.string().trim().min(2).max(140),
  price: z.coerce.number().positive(),
  categoryId: z.string().uuid(),
  condition: z.enum([ListingCondition.NEW, ListingCondition.USED]).default(ListingCondition.NEW),
  description: z.string().trim().min(5).max(2000),
  province: z.string().trim().min(2).max(80),
  district: z.string().trim().min(2).max(80),
  area: z.string().trim().min(2).max(120),
  brand: z.string().trim().max(80).optional(),
  contactPhone: z.string().trim().max(25).optional(),
});

export const updateShopProductSchema = createShopProductSchema.partial();

export const searchShopsQuerySchema = z.object({
  q: z.string().trim().optional(),
  category: z.string().trim().optional(),
  city: z.string().trim().optional(),
});

export const adminReviewShopSchema = z.object({
  approvalStatus: z.nativeEnum(ShopApprovalStatus),
  isVerified: z.boolean().default(false),
});

export type CreateShopInput = z.infer<typeof createShopSchema>;
export type UpdateShopInput = z.infer<typeof updateShopSchema>;
export type CreateShopProductInput = z.infer<typeof createShopProductSchema>;
export type UpdateShopProductInput = z.infer<typeof updateShopProductSchema>;
export type SearchShopsQuery = z.infer<typeof searchShopsQuerySchema>;
export type AdminReviewShopInput = z.infer<typeof adminReviewShopSchema>;
