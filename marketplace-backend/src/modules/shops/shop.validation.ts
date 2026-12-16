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
  referenceCode: z.string().trim().min(3).max(120).optional(),
  proofUrl: z.string().trim().url().max(500).optional(),
  receiptHash: z.string().trim().min(8).max(128).optional(),
});

export const applyShopSchema = createShopSchema.extend({
  referenceCode: z.string().trim().min(3).max(120).optional(),
  proofUrl: z.string().trim().url().max(500).optional(),
  receiptHash: z.string().trim().min(8).max(128).optional(),
});

export const renewShopSubscriptionSchema = z.object({
  referenceCode: z.string().trim().min(3).max(120),
  proofUrl: z.string().trim().url().max(500),
  receiptHash: z.string().trim().min(8).max(128).optional(),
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
  rejectionReason: z.string().trim().max(300).optional(),
});

export const submitShopVerificationSchema = z
  .object({
    cnicFrontKey: z.string().trim().min(5).max(500),
    cnicBackKey: z.string().trim().min(5).max(500),
    selfieKey: z.string().trim().min(5).max(500),
  })
  .strict();

export const adminReviewShopVerificationSchema = z
  .object({
    status: z.enum(['VERIFIED', 'REJECTED']),
    rejectionReason: z.string().trim().max(400).optional(),
  })
  .strict();

export type CreateShopInput = z.infer<typeof createShopSchema>;
export type ApplyShopInput = z.infer<typeof applyShopSchema>;
export type RenewShopSubscriptionInput = z.infer<typeof renewShopSubscriptionSchema>;
export type SubmitShopVerificationInput = z.infer<typeof submitShopVerificationSchema>;
export type AdminReviewShopVerificationInput = z.infer<
  typeof adminReviewShopVerificationSchema
>;
export type UpdateShopInput = z.infer<typeof updateShopSchema>;
export type CreateShopProductInput = z.infer<typeof createShopProductSchema>;
export type UpdateShopProductInput = z.infer<typeof updateShopProductSchema>;
export type SearchShopsQuery = z.infer<typeof searchShopsQuerySchema>;
export type AdminReviewShopInput = z.infer<typeof adminReviewShopSchema>;
