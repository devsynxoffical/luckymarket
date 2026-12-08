import { PrismaClient, UserStatus } from '@prisma/client';
import { AppError } from '../../middleware/error_handler';
import {
  CreateReviewInput,
  ListReviewsQuery,
  UpdateReviewInput,
} from './review.validation';

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class ReviewService {
  constructor(private readonly prisma: PrismaClient) {}

  async createReview(reviewerId: string, input: CreateReviewInput) {
    if (reviewerId === input.revieweeId) {
      throw new AppError(400, 'You cannot review yourself');
    }

    const reviewee = await this.prisma.user.findUnique({
      where: { id: input.revieweeId },
      select: { id: true, status: true, deletedAt: true },
    });
    if (
      !reviewee ||
      reviewee.status === UserStatus.DELETED ||
      reviewee.deletedAt !== null
    ) {
      throw new AppError(404, 'Target user not found');
    }

    if (input.listingId) {
      const listing = await this.prisma.listing.findUnique({
        where: { id: input.listingId },
        select: { id: true, sellerId: true, deletedAt: true },
      });
      if (!listing || listing.deletedAt !== null) {
        throw new AppError(404, 'Listing not found');
      }
      if (listing.sellerId !== input.revieweeId) {
        throw new AppError(
          400,
          'Listing does not belong to the reviewed seller',
        );
      }
    }

    const existing = await this.prisma.review.findFirst({
      where: {
        reviewerId,
        revieweeId: input.revieweeId,
        listingId: input.listingId ?? null,
      },
      select: { id: true },
    });
    if (existing) {
      throw new AppError(
        409,
        'You have already submitted a review for this seller/listing',
      );
    }

    return this.prisma.review.create({
      data: {
        reviewerId,
        revieweeId: input.revieweeId,
        listingId: input.listingId ?? null,
        rating: input.rating,
        comment: input.comment ?? null,
      },
      include: {
        reviewer: { select: { id: true, name: true, avatarUrl: true } },
        listing: { select: { id: true, title: true } },
      },
    });
  }

  async listUserReviews(revieweeId: string, query: ListReviewsQuery) {
    if (!uuidRegex.test(revieweeId)) {
      throw new AppError(400, 'Invalid user ID');
    }

    const skip = (query.page - 1) * query.limit;
    const [items, total, aggregate] = await Promise.all([
      this.prisma.review.findMany({
        where: { revieweeId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
        include: {
          reviewer: { select: { id: true, name: true, avatarUrl: true } },
          listing: { select: { id: true, title: true } },
        },
      }),
      this.prisma.review.count({ where: { revieweeId } }),
      this.prisma.review.aggregate({
        where: { revieweeId },
        _avg: { rating: true },
        _count: { rating: true },
      }),
    ]);

    return {
      summary: {
        averageRating: aggregate._avg.rating
          ? Number(aggregate._avg.rating.toFixed(2))
          : 0,
        totalReviews: aggregate._count.rating,
      },
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async updateMyReview(
    reviewId: string,
    actorUserId: string,
    input: UpdateReviewInput,
  ) {
    if (!uuidRegex.test(reviewId)) {
      throw new AppError(400, 'Invalid review ID');
    }

    const existing = await this.prisma.review.findUnique({
      where: { id: reviewId },
      select: { id: true, reviewerId: true },
    });
    if (!existing) {
      throw new AppError(404, 'Review not found');
    }
    if (existing.reviewerId !== actorUserId) {
      throw new AppError(403, 'Forbidden: you can only edit your own reviews');
    }

    return this.prisma.review.update({
      where: { id: reviewId },
      data: {
        ...(input.rating !== undefined ? { rating: input.rating } : {}),
        ...(input.comment !== undefined ? { comment: input.comment } : {}),
      },
      include: {
        reviewer: { select: { id: true, name: true, avatarUrl: true } },
        listing: { select: { id: true, title: true } },
      },
    });
  }

  async deleteMyReview(reviewId: string, actorUserId: string) {
    if (!uuidRegex.test(reviewId)) {
      throw new AppError(400, 'Invalid review ID');
    }

    const existing = await this.prisma.review.findUnique({
      where: { id: reviewId },
      select: { id: true, reviewerId: true },
    });
    if (!existing) {
      throw new AppError(404, 'Review not found');
    }
    if (existing.reviewerId !== actorUserId) {
      throw new AppError(
        403,
        'Forbidden: you can only delete your own reviews',
      );
    }

    await this.prisma.review.delete({ where: { id: reviewId } });
    return { deleted: true };
  }
}
