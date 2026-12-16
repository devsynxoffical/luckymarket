import {
  ListingStatus,
  ListingVisibility,
  NotificationType,
  PaymentPurpose,
  PaymentStatus,
  Prisma,
  PrismaClient,
  ReportStatus,
  RoleName,
  ShopApprovalStatus,
  ShopSubscriptionStatus,
  UserStatus,
} from '@prisma/client';
import { AppError } from '../../middleware/error_handler';
import {
  isShopSubscriptionActive,
  SHOP_SUBSCRIPTION_DURATION_DAYS,
} from '../../utils/payment_receipt';
import {
  AdminListingsQuery,
  AdminPaymentsQuery,
  AdminReportsQuery,
  AdminUsersQuery,
  ModerateListingInput,
  ResolveReportInput,
  UpdateUserRolesInput,
  UpdateUserStatusInput,
  VerifyPaymentInput,
} from './admin.validation';

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class AdminService {
  constructor(private readonly prisma: PrismaClient) {}

  async getDashboardStats() {
    const [
      totalUsers,
      totalListings,
      pendingListings,
      approvedListings,
      openListingReports,
      openUserReports,
      pendingPayments,
    ] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.listing.count({ where: { deletedAt: null } }),
      this.prisma.listing.count({
        where: { deletedAt: null, status: ListingStatus.PENDING },
      }),
      this.prisma.listing.count({
        where: { deletedAt: null, status: ListingStatus.APPROVED },
      }),
      this.prisma.listingReport.count({
        where: { status: { in: [ReportStatus.OPEN, ReportStatus.UNDER_REVIEW] } },
      }),
      this.prisma.userReport.count({
        where: { status: { in: [ReportStatus.OPEN, ReportStatus.UNDER_REVIEW] } },
      }),
      this.prisma.payment.count({ where: { status: PaymentStatus.PENDING } }),
    ]);

    return {
      users: { total: totalUsers },
      listings: {
        total: totalListings,
        pending: pendingListings,
        approved: approvedListings,
      },
      reports: {
        openListingReports,
        openUserReports,
      },
      payments: { pending: pendingPayments },
    };
  }

  async listListings(query: AdminListingsQuery) {
    const where: Prisma.ListingWhereInput = {
      deletedAt: null,
      ...(query.status ? { status: query.status } : {}),
      ...(query.q
        ? {
            OR: [
              { title: { contains: query.q, mode: 'insensitive' } },
              { description: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const skip = (query.page - 1) * query.limit;

    const [items, total] = await Promise.all([
      this.prisma.listing.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
        include: {
          seller: { select: { id: true, name: true, email: true } },
          category: { select: { id: true, name: true, slug: true } },
        },
      }),
      this.prisma.listing.count({ where }),
    ]);

    return {
      items: items.map((l) => ({ ...l, price: Number(l.price) })),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async moderateListing(
    listingId: string,
    moderatorId: string,
    input: ModerateListingInput,
  ) {
    if (!uuidRegex.test(listingId)) {
      throw new AppError(400, 'Invalid listing ID');
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.listing.findUnique({
        where: { id: listingId },
        select: {
          id: true,
          sellerId: true,
          title: true,
          status: true,
          visibility: true,
          deletedAt: true,
        },
      });

      if (!existing || existing.deletedAt !== null) {
        throw new AppError(404, 'Listing not found');
      }

      if (
        existing.status === ListingStatus.PENDING_PAYMENT &&
        input.status === ListingStatus.APPROVED
      ) {
        throw new AppError(
          409,
          'Paid advertisement cannot be approved before payment verification',
        );
      }

      const updated = await tx.listing.update({
        where: { id: listingId },
        data: { status: input.status },
      });

      if (
        input.status === ListingStatus.APPROVED &&
        existing.status !== ListingStatus.APPROVED &&
        existing.visibility === ListingVisibility.MARKETPLACE
      ) {
        const shop = await tx.shop.findUnique({
          where: { ownerId: existing.sellerId },
        });
        const hasActiveShop = shop ? isShopSubscriptionActive(shop) : false;
        if (!hasActiveShop) {
          await tx.user.update({
            where: { id: existing.sellerId },
            data: { freeAdsUsed: { increment: 1 } },
          });
        }
      }

      await tx.moderationHistory.create({
        data: {
          moderatorId,
          targetType: 'LISTING',
          targetId: listingId,
          previousStatus: existing.status,
          newStatus: input.status,
          reason: input.reason ?? null,
        },
      });

      await tx.adminLog.create({
        data: {
          adminId: moderatorId,
          action: 'LISTING_MODERATED',
          targetType: 'LISTING',
          targetId: listingId,
          metadata: {
            previousStatus: existing.status,
            newStatus: input.status,
            reason: input.reason ?? null,
          } as Prisma.InputJsonValue,
        },
      });

      if (
        input.status === ListingStatus.APPROVED ||
        input.status === ListingStatus.REJECTED
      ) {
        await tx.notification.create({
          data: {
            userId: existing.sellerId,
            type:
              input.status === ListingStatus.APPROVED
                ? NotificationType.LISTING_APPROVED
                : NotificationType.LISTING_REJECTED,
            title:
              input.status === ListingStatus.APPROVED
                ? 'Listing Approved'
                : 'Listing Rejected',
            body:
              input.status === ListingStatus.APPROVED
                ? `Your listing "${existing.title}" is now live.`
                : `Your listing "${existing.title}" was rejected.${input.reason ? ` Reason: ${input.reason}` : ''}`,
            data: { listingId },
          },
        });
      }

      return { ...updated, price: Number(updated.price) };
    });
  }

  async listUsers(query: AdminUsersQuery) {
    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      ...(query.status ? { status: query.status } : {}),
      ...(query.q
        ? {
            OR: [
              { name: { contains: query.q, mode: 'insensitive' } },
              { email: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const skip = (query.page - 1) * query.limit;

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
        include: {
          roles: { include: { role: { select: { name: true } } } },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      items: items.map((u) => ({
        id: u.id,
        firebaseUid: u.firebaseUid,
        name: u.name,
        email: u.email,
        phone: u.phone,
        status: u.status,
        isVerified: u.isVerified,
        roles: u.roles.map((r) => r.role.name),
        createdAt: u.createdAt.toISOString(),
      })),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async updateUserStatus(
    targetUserId: string,
    actorId: string,
    actorRoles: RoleName[],
    input: UpdateUserStatusInput,
  ) {
    if (!uuidRegex.test(targetUserId)) {
      throw new AppError(400, 'Invalid user ID');
    }
    if (targetUserId === actorId) {
      throw new AppError(400, 'You cannot change your own account status');
    }

    return this.prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({
        where: { id: targetUserId },
        include: { roles: { include: { role: { select: { name: true } } } } },
      });
      if (!target || target.deletedAt !== null) {
        throw new AppError(404, 'User not found');
      }

      const targetRoles = target.roles.map((r) => r.role.name);
      if (
        targetRoles.includes(RoleName.SUPER_ADMIN) &&
        !actorRoles.includes(RoleName.SUPER_ADMIN)
      ) {
        throw new AppError(
          403,
          'Forbidden: only SUPER_ADMIN can modify a SUPER_ADMIN account',
        );
      }

      const updated = await tx.user.update({
        where: { id: targetUserId },
        data: { status: input.status },
      });

      await tx.adminLog.create({
        data: {
          adminId: actorId,
          action: 'USER_STATUS_UPDATED',
          targetType: 'USER',
          targetId: targetUserId,
          metadata: {
            previousStatus: target.status,
            newStatus: input.status,
            reason: input.reason ?? null,
          } as Prisma.InputJsonValue,
        },
      });

      return updated;
    });
  }

  async updateUserRoles(
    targetUserId: string,
    actorId: string,
    input: UpdateUserRolesInput,
  ) {
    if (!uuidRegex.test(targetUserId)) {
      throw new AppError(400, 'Invalid user ID');
    }

    const uniqueRoles = Array.from(new Set(input.roles));
    if (
      targetUserId === actorId &&
      !uniqueRoles.includes(RoleName.SUPER_ADMIN)
    ) {
      throw new AppError(
        400,
        'SUPER_ADMIN cannot remove their own SUPER_ADMIN role',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({
        where: { id: targetUserId },
        select: { id: true, deletedAt: true },
      });
      if (!target || target.deletedAt !== null) {
        throw new AppError(404, 'User not found');
      }

      await tx.userRole.deleteMany({ where: { userId: targetUserId } });

      for (const roleName of uniqueRoles) {
        const role = await tx.role.upsert({
          where: { name: roleName },
          update: {},
          create: { name: roleName },
        });
        await tx.userRole.create({
          data: { userId: targetUserId, roleId: role.id },
        });
      }

      await tx.adminLog.create({
        data: {
          adminId: actorId,
          action: 'USER_ROLES_UPDATED',
          targetType: 'USER',
          targetId: targetUserId,
          metadata: { roles: uniqueRoles } as Prisma.InputJsonValue,
        },
      });

      return { userId: targetUserId, roles: uniqueRoles };
    });
  }

  async listListingReports(query: AdminReportsQuery) {
    const where: Prisma.ListingReportWhereInput = query.status
      ? { status: query.status }
      : {};
    const skip = (query.page - 1) * query.limit;

    const [items, total] = await Promise.all([
      this.prisma.listingReport.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
        include: {
          reporter: { select: { id: true, name: true } },
          listing: { select: { id: true, title: true, status: true } },
        },
      }),
      this.prisma.listingReport.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async resolveListingReport(
    reportId: string,
    adminId: string,
    input: ResolveReportInput,
  ) {
    if (!uuidRegex.test(reportId)) {
      throw new AppError(400, 'Invalid report ID');
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.listingReport.findUnique({
        where: { id: reportId },
      });
      if (!existing) throw new AppError(404, 'Listing report not found');

      const updated = await tx.listingReport.update({
        where: { id: reportId },
        data: {
          status: input.status,
          resolvedById: adminId,
          resolutionNote: input.resolutionNote ?? null,
          resolvedAt: new Date(),
        },
      });

      await tx.adminLog.create({
        data: {
          adminId,
          action: 'LISTING_REPORT_RESOLVED',
          targetType: 'LISTING_REPORT',
          targetId: reportId,
          metadata: { status: input.status } as Prisma.InputJsonValue,
        },
      });

      return updated;
    });
  }

  async listUserReports(query: AdminReportsQuery) {
    const where: Prisma.UserReportWhereInput = query.status
      ? { status: query.status }
      : {};
    const skip = (query.page - 1) * query.limit;

    const [items, total] = await Promise.all([
      this.prisma.userReport.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
        include: {
          reporter: { select: { id: true, name: true } },
          reportedUser: { select: { id: true, name: true, status: true } },
        },
      }),
      this.prisma.userReport.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async resolveUserReport(
    reportId: string,
    adminId: string,
    input: ResolveReportInput,
  ) {
    if (!uuidRegex.test(reportId)) {
      throw new AppError(400, 'Invalid report ID');
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.userReport.findUnique({
        where: { id: reportId },
      });
      if (!existing) throw new AppError(404, 'User report not found');

      const updated = await tx.userReport.update({
        where: { id: reportId },
        data: {
          status: input.status,
          resolvedById: adminId,
          resolutionNote: input.resolutionNote ?? null,
          resolvedAt: new Date(),
        },
      });

      await tx.adminLog.create({
        data: {
          adminId,
          action: 'USER_REPORT_RESOLVED',
          targetType: 'USER_REPORT',
          targetId: reportId,
          metadata: { status: input.status } as Prisma.InputJsonValue,
        },
      });

      return updated;
    });
  }

  async listPayments(query: AdminPaymentsQuery) {
    const where: Prisma.PaymentWhereInput = query.status
      ? { status: query.status }
      : {};
    const skip = (query.page - 1) * query.limit;

    const [items, total] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
        include: {
          user: { select: { id: true, name: true, email: true } },
          package: { select: { id: true, name: true, durationDays: true, isFeatured: true } },
          listing: { select: { id: true, title: true } },
        },
      }),
      this.prisma.payment.count({ where }),
    ]);

    return {
      items: items.map((p) => ({ ...p, amount: Number(p.amount) })),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async verifyPayment(
    paymentId: string,
    adminId: string,
    input: VerifyPaymentInput,
  ) {
    if (!uuidRegex.test(paymentId)) {
      throw new AppError(400, 'Invalid payment ID');
    }

    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({
        where: { id: paymentId },
        include: {
          package: true,
          shop: true,
          shopSubscription: true,
          listing: { select: { id: true, title: true } },
        },
      });
      if (!payment) {
        throw new AppError(404, 'Payment record not found');
      }

      const now = new Date();
      const updated = await tx.payment.update({
        where: { id: paymentId },
        data: {
          status: input.status,
          rejectionReason:
            input.status === PaymentStatus.REJECTED ? (input.note ?? null) : null,
          verifiedById: adminId,
          verifiedAt: now,
        },
      });

      if (
        input.status === PaymentStatus.VERIFIED &&
        payment.listingId &&
        payment.package
      ) {
        const nextExpiry = new Date(
          Date.now() + payment.package.durationDays * 24 * 60 * 60 * 1000,
        );
        await tx.listing.update({
          where: { id: payment.listingId },
          data: {
            ...(payment.package.isFeatured ? { isFeatured: true } : {}),
            expiresAt: nextExpiry,
          },
        });
      }

      if (
        payment.purpose === PaymentPurpose.SHOP_APPLICATION &&
        payment.shopId
      ) {
        const durationDays =
          payment.shopSubscription?.durationDays ?? SHOP_SUBSCRIPTION_DURATION_DAYS;
        const expiresAt = new Date(
          now.getTime() + durationDays * 24 * 60 * 60 * 1000,
        );
        if (input.status === PaymentStatus.VERIFIED) {
          await tx.shop.update({
            where: { id: payment.shopId },
            data: {
              approvalStatus: ShopApprovalStatus.APPROVED,
              subscriptionStatus: ShopSubscriptionStatus.ACTIVE,
              subscriptionStartedAt: now,
              subscriptionExpiresAt: expiresAt,
              isTemporarilyDeactivated: false,
              deactivatedAt: null,
              rejectionReason: null,
              reminder7DaySentFor: null,
              reminder1DaySentFor: null,
              expiredNoticeSentFor: null,
            },
          });
          if (payment.shopSubscriptionId) {
            await tx.shopSubscription.update({
              where: { id: payment.shopSubscriptionId },
              data: {
                status: ShopSubscriptionStatus.ACTIVE,
                startsAt: now,
                expiresAt,
                approvedById: adminId,
                approvedAt: now,
              },
            });
          }
          await tx.notification.create({
            data: {
              userId: payment.userId,
              type: NotificationType.SHOP_APPROVED,
              title: 'Shop Approved & Activated',
              body: `Your shop "${payment.shop?.name ?? 'Shop'}" is now active for 30 days with unlimited product ads.`,
              data: { shopId: payment.shopId, paymentId },
            },
          });
        } else if (input.status === PaymentStatus.REJECTED) {
          await tx.shop.update({
            where: { id: payment.shopId },
            data: {
              approvalStatus: ShopApprovalStatus.REJECTED,
              subscriptionStatus: ShopSubscriptionStatus.REJECTED,
              rejectionReason: input.note ?? 'Payment verification rejected',
            },
          });
          if (payment.shopSubscriptionId) {
            await tx.shopSubscription.update({
              where: { id: payment.shopSubscriptionId },
              data: {
                status: ShopSubscriptionStatus.REJECTED,
                rejectedReason: input.note ?? 'Payment verification rejected',
              },
            });
          }
          await tx.notification.create({
            data: {
              userId: payment.userId,
              type: NotificationType.SHOP_REJECTED,
              title: 'Shop Application Rejected',
              body: `Your shop application payment was rejected.${input.note ? ` Reason: ${input.note}` : ''}`,
              data: { shopId: payment.shopId, paymentId },
            },
          });
        }
      }

      if (payment.purpose === PaymentPurpose.SHOP_RENEWAL && payment.shopId) {
        const durationDays =
          payment.shopSubscription?.durationDays ?? SHOP_SUBSCRIPTION_DURATION_DAYS;
        const baseTime =
          payment.shop?.subscriptionExpiresAt &&
          payment.shop.subscriptionExpiresAt.getTime() > now.getTime()
            ? payment.shop.subscriptionExpiresAt.getTime()
            : now.getTime();
        const nextExpiry = new Date(
          baseTime + durationDays * 24 * 60 * 60 * 1000,
        );

        if (input.status === PaymentStatus.VERIFIED) {
          await tx.shop.update({
            where: { id: payment.shopId },
            data: {
              approvalStatus: ShopApprovalStatus.APPROVED,
              subscriptionStatus: ShopSubscriptionStatus.ACTIVE,
              subscriptionStartedAt: now,
              subscriptionExpiresAt: nextExpiry,
              isTemporarilyDeactivated: false,
              deactivatedAt: null,
              reminder7DaySentFor: null,
              reminder1DaySentFor: null,
              expiredNoticeSentFor: null,
            },
          });
          if (payment.shopSubscriptionId) {
            await tx.shopSubscription.update({
              where: { id: payment.shopSubscriptionId },
              data: {
                status: ShopSubscriptionStatus.ACTIVE,
                startsAt: now,
                expiresAt: nextExpiry,
                approvedById: adminId,
                approvedAt: now,
              },
            });
          }
          await tx.notification.create({
            data: {
              userId: payment.userId,
              type: NotificationType.SHOP_SUBSCRIPTION_RENEWED,
              title: 'Shop Subscription Renewed',
              body: `Your shop "${payment.shop?.name ?? 'Shop'}" subscription has been renewed until ${nextExpiry.toISOString().slice(0, 10)}.`,
              data: { shopId: payment.shopId, paymentId },
            },
          });
        } else if (input.status === PaymentStatus.REJECTED) {
          if (payment.shopSubscriptionId) {
            await tx.shopSubscription.update({
              where: { id: payment.shopSubscriptionId },
              data: {
                status: ShopSubscriptionStatus.REJECTED,
                rejectedReason: input.note ?? 'Renewal payment rejected',
              },
            });
          }
          await tx.notification.create({
            data: {
              userId: payment.userId,
              type: NotificationType.PAYMENT_REJECTED,
              title: 'Shop Renewal Rejected',
              body: `Your shop renewal payment was rejected.${input.note ? ` Reason: ${input.note}` : ''}`,
              data: { shopId: payment.shopId, paymentId },
            },
          });
        }
      }

      if (payment.purpose === PaymentPurpose.PAID_AD && payment.listingId) {
        if (input.status === PaymentStatus.VERIFIED) {
          await tx.listing.update({
            where: { id: payment.listingId },
            data: { status: ListingStatus.APPROVED },
          });
          await tx.notification.create({
            data: {
              userId: payment.userId,
              type: NotificationType.LISTING_APPROVED,
              title: 'Paid Ad Approved & Published',
              body: `Payment verified! Your advertisement "${payment.listing?.title ?? 'Listing'}" is now live.`,
              data: { listingId: payment.listingId, paymentId },
            },
          });
        } else if (input.status === PaymentStatus.REJECTED) {
          await tx.listing.update({
            where: { id: payment.listingId },
            data: { status: ListingStatus.REJECTED },
          });
          await tx.notification.create({
            data: {
              userId: payment.userId,
              type: NotificationType.PAYMENT_REJECTED,
              title: 'Ad Payment Rejected',
              body: `Your Rs. 50 payment for "${payment.listing?.title ?? 'Listing'}" was rejected.${input.note ? ` Reason: ${input.note}` : ''}`,
              data: { listingId: payment.listingId, paymentId },
            },
          });
        }
      }

      if (
        payment.purpose === PaymentPurpose.LISTING_PROMOTION &&
        payment.listingId
      ) {
        const promo = await tx.listingPromotion.findUnique({
          where: { paymentId },
        });
        if (promo) {
          if (input.status === PaymentStatus.VERIFIED) {
            const pkg = await tx.package.findUnique({
              where: { id: promo.packageId },
            });
            const durationDays = pkg?.durationDays ?? 7;
            const expiresAt = new Date(
              now.getTime() + durationDays * 24 * 60 * 60 * 1000,
            );
            await tx.listingPromotion.update({
              where: { id: promo.id },
              data: {
                status: 'ACTIVE',
                startsAt: now,
                expiresAt,
              },
            });
            await tx.listing.update({
              where: { id: payment.listingId },
              data: { isFeatured: true },
            });
          } else if (input.status === PaymentStatus.REJECTED) {
            await tx.listingPromotion.update({
              where: { id: promo.id },
              data: { status: 'REJECTED' },
            });
          }
        }
      }

      await tx.adminLog.create({
        data: {
          adminId,
          action: 'PAYMENT_VERIFICATION_UPDATED',
          targetType: 'PAYMENT',
          targetId: paymentId,
          metadata: {
            previousStatus: payment.status,
            newStatus: input.status,
            note: input.note ?? null,
          } as Prisma.InputJsonValue,
        },
      });

      return { ...updated, amount: Number(updated.amount) };
    });
  }

  async listAdminLogs(page: number, limit: number) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      this.prisma.adminLog.findMany({
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          admin: { select: { id: true, name: true, email: true } },
        },
      }),
      this.prisma.adminLog.count(),
    ]);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }
}
