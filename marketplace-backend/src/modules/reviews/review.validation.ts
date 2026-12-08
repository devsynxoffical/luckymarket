import { z } from 'zod';

export const createReviewSchema = z
  .object({
    revieweeId: z.string().uuid('revieweeId must be a valid UUID'),
    listingId: z
      .string()
      .uuid('listingId must be a valid UUID')
      .optional()
      .nullable(),
    rating: z.coerce.number().int().min(1).max(5),
    comment: z.string().trim().max(1000).optional().nullable(),
  })
  .strict();

export const updateReviewSchema = z
  .object({
    rating: z.coerce.number().int().min(1).max(5).optional(),
    comment: z.string().trim().max(1000).optional().nullable(),
  })
  .strict();

export const listReviewsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

export type CreateReviewInput = z.infer<typeof createReviewSchema>;
export type UpdateReviewInput = z.infer<typeof updateReviewSchema>;
export type ListReviewsQuery = z.infer<typeof listReviewsQuerySchema>;
