import { ReportReason } from '@prisma/client';
import { z } from 'zod';

export const blockUserSchema = z
  .object({
    userId: z.string().uuid('userId must be a valid UUID'),
  })
  .strict();

export const reportUserSchema = z
  .object({
    reportedUserId: z.string().uuid('reportedUserId must be a valid UUID'),
    conversationId: z
      .string()
      .uuid('conversationId must be a valid UUID')
      .optional(),
    reason: z.nativeEnum(ReportReason),
    details: z.string().trim().max(1000).optional(),
  })
  .strict();

export const reportListingSchema = z
  .object({
    listingId: z.string().uuid('listingId must be a valid UUID'),
    reason: z.nativeEnum(ReportReason),
    details: z.string().trim().max(1000).optional(),
  })
  .strict();

export type ReportUserInput = z.infer<typeof reportUserSchema>;
export type ReportListingInput = z.infer<typeof reportListingSchema>;
