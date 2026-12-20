import {
  ListingStatus,
  ListingVisibility,
  PaymentPurpose,
  PaymentStatus,
  PromotionStatus,
  ReferralStatus,
  ReportStatus,
  RoleName,
  ShopApprovalStatus,
  ShopSubscriptionStatus,
  ShopVerificationStatus,
  UserStatus,
} from '@prisma/client';
import { z } from 'zod';

const booleanQuerySchema = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((val) => (typeof val === 'boolean' ? val : val === 'true'));

export const adminPaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export const adminListingsQuerySchema = adminPaginationQuerySchema.extend({
  status: z.nativeEnum(ListingStatus).optional(),
  visibility: z.nativeEnum(ListingVisibility).optional(),
  categoryId: z.string().uuid().optional(),
  sellerId: z.string().uuid().optional(),
  isFeatured: booleanQuerySchema.optional(),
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

export const adminUpdateListingSchema = z
  .object({
    title: z.string().trim().min(3).max(120).optional(),
    description: z.string().trim().min(3).max(4000).optional(),
    price: z.coerce.number().min(0).optional(),
    isFeatured: z.boolean().optional(),
    expiresAt: z.string().datetime().nullable().optional(),
    status: z.nativeEnum(ListingStatus).optional(),
    categoryId: z.string().uuid().optional(),
  })
  .strict();

export const bulkModerateListingsSchema = z
  .object({
    listingIds: z.array(z.string().uuid()).min(1).max(100),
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
  verificationStatus: z.nativeEnum(ShopVerificationStatus).optional(),
  role: z.nativeEnum(RoleName).optional(),
  isVerified: booleanQuerySchema.optional(),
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

export const updateUserQuotaSchema = z
  .object({
    freeAdsBonus: z.coerce.number().int().min(0).max(10000).optional(),
    freeAdsUsed: z.coerce.number().int().min(0).max(10000).optional(),
    isVerified: z.boolean().optional(),
    reason: z.string().trim().max(500).optional(),
  })
  .strict()
  .refine(
    (v) =>
      v.freeAdsBonus !== undefined ||
      v.freeAdsUsed !== undefined ||
      v.isVerified !== undefined,
    'Provide freeAdsBonus, freeAdsUsed, or isVerified',
  );

export const adminShopsQuerySchema = adminPaginationQuerySchema.extend({
  approvalStatus: z.nativeEnum(ShopApprovalStatus).optional(),
  subscriptionStatus: z.nativeEnum(ShopSubscriptionStatus).optional(),
  verificationStatus: z.nativeEnum(ShopVerificationStatus).optional(),
  q: z.string().trim().max(100).optional(),
});

export const updateShopSubscriptionSchema = z
  .object({
    action: z.enum(['ACTIVATE', 'EXTEND', 'SUSPEND', 'DEACTIVATE', 'REACTIVATE']),
    durationDays: z.coerce.number().int().min(1).max(3650).optional(),
    reason: z.string().trim().max(500).optional(),
  })
  .strict();

export const adminVerificationsQuerySchema = adminPaginationQuerySchema.extend({
  status: z.nativeEnum(ShopVerificationStatus).optional(),
});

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
  purpose: z.nativeEnum(PaymentPurpose).optional(),
  q: z.string().trim().max(100).optional(),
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

export const adminPromotionsQuerySchema = adminPaginationQuerySchema.extend({
  status: z.nativeEnum(PromotionStatus).optional(),
});

export const updatePromotionSchema = z
  .object({
    status: z.enum([
      PromotionStatus.ACTIVE,
      PromotionStatus.EXPIRED,
      PromotionStatus.REJECTED,
    ]),
    durationDays: z.coerce.number().int().min(1).max(365).optional(),
    note: z.string().trim().max(500).optional(),
  })
  .strict();

export const adminReviewsQuerySchema = adminPaginationQuerySchema.extend({
  q: z.string().trim().max(100).optional(),
});

export const adminReferralsQuerySchema = adminPaginationQuerySchema.extend({
  status: z.nativeEnum(ReferralStatus).optional(),
});

export const updateReferralSchema = z
  .object({
    status: z.enum([ReferralStatus.REWARDED, ReferralStatus.REJECTED]),
    note: z.string().trim().max(500).optional(),
  })
  .strict();

export const broadcastNotificationSchema = z
  .object({
    audience: z.enum(['ALL', 'SHOP_OWNERS', 'VERIFIED_USERS', 'SPECIFIC']),
    title: z.string().trim().min(2).max(120),
    body: z.string().trim().min(2).max(1000),
    userIds: z.array(z.string().uuid()).max(500).optional(),
    data: z.record(z.unknown()).optional(),
  })
  .strict()
  .refine(
    (v) => v.audience !== 'SPECIFIC' || (v.userIds && v.userIds.length > 0),
    'userIds is required when audience is SPECIFIC',
  );

export const adminLogsQuerySchema = adminPaginationQuerySchema.extend({
  action: z.string().trim().max(80).optional(),
  targetType: z.string().trim().max(80).optional(),
  adminId: z.string().uuid().optional(),
});

export type AdminListingsQuery = z.infer<typeof adminListingsQuerySchema>;
export type ModerateListingInput = z.infer<typeof moderateListingSchema>;
export type AdminUpdateListingInput = z.infer<typeof adminUpdateListingSchema>;
export type BulkModerateListingsInput = z.infer<typeof bulkModerateListingsSchema>;
export type AdminUsersQuery = z.infer<typeof adminUsersQuerySchema>;
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>;
export type UpdateUserRolesInput = z.infer<typeof updateUserRolesSchema>;
export type UpdateUserQuotaInput = z.infer<typeof updateUserQuotaSchema>;
export type AdminShopsQuery = z.infer<typeof adminShopsQuerySchema>;
export type UpdateShopSubscriptionInput = z.infer<typeof updateShopSubscriptionSchema>;
export type AdminVerificationsQuery = z.infer<typeof adminVerificationsQuerySchema>;
export type AdminReportsQuery = z.infer<typeof adminReportsQuerySchema>;
export type ResolveReportInput = z.infer<typeof resolveReportSchema>;
export type AdminPaymentsQuery = z.infer<typeof adminPaymentsQuerySchema>;
export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>;
export type AdminPromotionsQuery = z.infer<typeof adminPromotionsQuerySchema>;
export type UpdatePromotionInput = z.infer<typeof updatePromotionSchema>;
export type AdminReviewsQuery = z.infer<typeof adminReviewsQuerySchema>;
export type AdminReferralsQuery = z.infer<typeof adminReferralsQuerySchema>;
export type UpdateReferralInput = z.infer<typeof updateReferralSchema>;
export type BroadcastNotificationInput = z.infer<typeof broadcastNotificationSchema>;
export const adminUpdateShopSubscriptionSchema = updateShopSubscriptionSchema;
export const adminUpdatePromotionSchema = updatePromotionSchema;
export const adminUpdateReferralSchema = updateReferralSchema;

export type AdminUpdateShopSubscriptionInput = UpdateShopSubscriptionInput;
export type AdminUpdatePromotionInput = UpdatePromotionInput;
export type AdminUpdateReferralInput = UpdateReferralInput;
export type AdminLogsQuery = z.infer<typeof adminLogsQuerySchema>;
