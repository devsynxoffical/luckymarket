import { PaymentStatus } from '@prisma/client';
import { z } from 'zod';

export const createPaymentSchema = z
  .object({
    packageId: z.string().uuid('packageId must be a valid UUID'),
    listingId: z
      .string()
      .uuid('listingId must be a valid UUID')
      .optional()
      .nullable(),
    referenceCode: z.string().trim().min(3).max(120),
    proofUrl: z.string().trim().url().max(500).optional().nullable(),
  })
  .strict();

export const createAdPaymentReceiptSchema = z
  .object({
    listingId: z.string().uuid('listingId must be a valid UUID'),
    referenceCode: z.string().trim().min(3).max(120),
    proofUrl: z.string().trim().url().max(500),
    receiptHash: z.string().trim().min(8).max(128).optional(),
  })
  .strict();

export const listMyPaymentsQuerySchema = z.object({
  status: z.nativeEnum(PaymentStatus).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
export type CreateAdPaymentReceiptInput = z.infer<
  typeof createAdPaymentReceiptSchema
>;
export type ListMyPaymentsQuery = z.infer<typeof listMyPaymentsQuerySchema>;
