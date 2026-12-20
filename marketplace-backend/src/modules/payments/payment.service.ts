import {
  ListingStatus,
  NotificationType,
  PaymentPurpose,
  PaymentStatus,
  Prisma,
  PrismaClient,
} from '@prisma/client';
import { FirebaseMessagingProvider } from '../../config/firebase';
import { AppError } from '../../middleware/error_handler';
import {
  assertNoDuplicateReceipt,
  computeReceiptHash,
  getMonetizationConfig,
} from '../../utils/payment_receipt';
import { NotificationService } from '../notifications/notification.service';
import {
  CreateAdPaymentReceiptInput,
  CreatePaymentInput,
  ListMyPaymentsQuery,
} from './payment.validation';

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class PaymentService {
  private readonly notifications: NotificationService;

  constructor(
    private readonly prisma: PrismaClient,
    firebaseMessaging?: FirebaseMessagingProvider,
  ) {
    this.notifications = new NotificationService(prisma, firebaseMessaging);
  }

  async submitAdPaymentReceipt(
    userId: string,
    input: CreateAdPaymentReceiptInput,
  ) {
    const listing = await this.prisma.listing.findFirst({
      where: {
        id: input.listingId,
        sellerId: userId,
        deletedAt: null,
      },
      select: { id: true, title: true, status: true },
    });
    if (!listing) {
      throw new AppError(404, 'Listing not found');
    }
    if (listing.status !== ListingStatus.PENDING_PAYMENT) {
      throw new AppError(
        409,
        'This advertisement does not currently require a paid ad receipt',
      );
    }

    const existingPending = await this.prisma.payment.findFirst({
      where: {
        listingId: listing.id,
        purpose: PaymentPurpose.PAID_AD,
        status: PaymentStatus.PENDING,
      },
      select: { id: true },
    });
    if (existingPending) {
      throw new AppError(
        409,
        'A payment receipt for this advertisement is already pending verification',
      );
    }

    const config = await getMonetizationConfig(this.prisma);
    const paidAdFeePkr = config.paidAdFeePkr;

    const rawProofUrl = (input.proofUrl ?? '').trim();
    const rawRef = (input.referenceCode ?? '').trim();
    const receiptHash = rawProofUrl
      ? computeReceiptHash(rawProofUrl, input.receiptHash)
      : input.receiptHash ?? null;
    await assertNoDuplicateReceipt(this.prisma, rawRef, receiptHash);

    const payment = await this.prisma.payment.create({
      data: {
        userId,
        listingId: listing.id,
        purpose: PaymentPurpose.PAID_AD,
        amount: new Prisma.Decimal(paidAdFeePkr),
        currency: 'PKR',
        status: PaymentStatus.PENDING,
        referenceCode: rawRef || `RECEIPT-${Date.now()}`,
        proofUrl: rawProofUrl || null,
        receiptHash,
      },
    });

    await this.notifications.createAndDispatch({
      userId,
      type: NotificationType.PAYMENT_SUBMITTED,
      title: 'Ad Payment Receipt Submitted',
      body: `Your Rs. ${paidAdFeePkr} payment receipt (${payment.referenceCode}) for "${listing.title}" is pending admin verification.`,
      data: { listingId: listing.id, paymentId: payment.id },
    });

    return {
      ...payment,
      amount: Number(payment.amount),
    };
  }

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

    const receiptHash = computeReceiptHash(input.proofUrl, null);
    await assertNoDuplicateReceipt(
      this.prisma,
      input.referenceCode,
      receiptHash,
    );

    // Never trust client-supplied amount or auto-verify without admin/gateway verification.
    const created = await this.prisma.payment.create({
      data: {
        userId,
        packageId: pkg.id,
        listingId: input.listingId ?? null,
        purpose: PaymentPurpose.PACKAGE,
        amount: new Prisma.Decimal(pkg.price),
        currency: 'PKR',
        status: PaymentStatus.PENDING,
        referenceCode: input.referenceCode.trim(),
        proofUrl: input.proofUrl ?? null,
        receiptHash,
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
