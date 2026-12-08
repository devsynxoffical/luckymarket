import { PaymentStatus, Prisma, PrismaClient } from '@prisma/client';
import { AppError } from '../../middleware/error_handler';
import {
  CreatePaymentInput,
  ListMyPaymentsQuery,
} from './payment.validation';

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class PaymentService {
  constructor(private readonly prisma: PrismaClient) {}

  async submitPayment(userId: string, input: CreatePaymentInput) {
    const pkg = await this.prisma.package.findFirst({
      where: { id: input.packageId, isActive: true },
    });
    if (!pkg) {
      throw new AppError(404, 'Selected package not found or inactive');
    }

    if (input.listingId) {
      const listing = await this.prisma.listing.findUnique({
        where: { id: input.listingId },
        select: { id: true, sellerId: true, deletedAt: true },
      });
      if (!listing || listing.deletedAt !== null) {
        throw new AppError(404, 'Listing not found');
      }
      if (listing.sellerId !== userId) {
        throw new AppError(
          403,
          'Forbidden: you can only purchase packages for your own listings',
        );
      }
    }

    // Never trust client-supplied amount or auto-verify without admin/gateway verification.
    const created = await this.prisma.payment.create({
      data: {
        userId,
        packageId: pkg.id,
        listingId: input.listingId ?? null,
        amount: new Prisma.Decimal(pkg.price),
        currency: 'PKR',
        status: PaymentStatus.PENDING,
        referenceCode: input.referenceCode,
        proofUrl: input.proofUrl ?? null,
      },
      include: {
        package: { select: { id: true, name: true, durationDays: true, isFeatured: true } },
        listing: { select: { id: true, title: true } },
      },
    });

    return {
      ...created,
      amount: Number(created.amount),
    };
  }

  async listMyPayments(userId: string, query: ListMyPaymentsQuery) {
    const where: Prisma.PaymentWhereInput = {
      userId,
      ...(query.status ? { status: query.status } : {}),
    };
    const skip = (query.page - 1) * query.limit;

    const [items, total] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
        include: {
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

  async getMyPaymentById(userId: string, paymentId: string) {
    if (!uuidRegex.test(paymentId)) {
      throw new AppError(400, 'Invalid payment ID');
    }

    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        package: { select: { id: true, name: true, durationDays: true, isFeatured: true } },
        listing: { select: { id: true, title: true } },
      },
    });

    if (!payment || payment.userId !== userId) {
      throw new AppError(404, 'Payment record not found');
    }

    return {
      ...payment,
      amount: Number(payment.amount),
    };
  }
}
