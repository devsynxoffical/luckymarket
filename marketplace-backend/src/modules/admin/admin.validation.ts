import {
  ListingStatus,
  PaymentStatus,
  ReportStatus,
  RoleName,
  UserStatus,
} from '@prisma/client';
import { z } from 'zod';

export const adminPaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export const adminListingsQuerySchema = adminPaginationQuerySchema.extend({
  status: z.nativeEnum(ListingStatus).optional(),
  q: z.string().trim().max(100).optional(),
});

export const moderateListingSchema = z
  .object({
    status: z.enum([
      ListingStatus.APPROVED,
      ListingStatus.REJECTED,
      ListingStatus.EXPIRED,
      ListingStatus.PAUSED,
    ]),
    reason: z.string().trim().max(500).optional(),
  })
  .strict();

export const adminUsersQuerySchema = adminPaginationQuerySchema.extend({
  status: z.nativeEnum(UserStatus).optional(),
  q: z.string().trim().max(100).optional(),
});

export const updateUserStatusSchema = z
  .object({
    status: z.enum([
      UserStatus.ACTIVE,
      UserStatus.SUSPENDED,
      UserStatus.BLOCKED,
    ]),
    reason: z.string().trim().max(500).optional(),
  })
  .strict();

export const updateUserRolesSchema = z
  .object({
    roles: z.array(z.nativeEnum(RoleName)).min(1).max(4),
  })
  .strict();

export const adminReportsQuerySchema = adminPaginationQuerySchema.extend({
  status: z.nativeEnum(ReportStatus).optional(),
});

export const resolveReportSchema = z
  .object({
    status: z.enum([
      ReportStatus.UNDER_REVIEW,
      ReportStatus.RESOLVED,
      ReportStatus.DISMISSED,
    ]),
    resolutionNote: z.string().trim().max(500).optional(),
  })
  .strict();

export const adminPaymentsQuerySchema = adminPaginationQuerySchema.extend({
  status: z.nativeEnum(PaymentStatus).optional(),
});

export const verifyPaymentSchema = z
  .object({
    status: z.enum([
      PaymentStatus.VERIFIED,
      PaymentStatus.REJECTED,
      PaymentStatus.REFUNDED,
    ]),
    note: z.string().trim().max(500).optional(),
  })
  .strict();

export type AdminListingsQuery = z.infer<typeof adminListingsQuerySchema>;
export type ModerateListingInput = z.infer<typeof moderateListingSchema>;
export type AdminUsersQuery = z.infer<typeof adminUsersQuerySchema>;
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>;
export type UpdateUserRolesInput = z.infer<typeof updateUserRolesSchema>;
export type AdminReportsQuery = z.infer<typeof adminReportsQuerySchema>;
export type ResolveReportInput = z.infer<typeof resolveReportSchema>;
export type AdminPaymentsQuery = z.infer<typeof adminPaymentsQuerySchema>;
export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>;
