import { z } from 'zod';

export const uploadListingImagesBodySchema = z
  .object({
    mainIndex: z.coerce.number().int().min(0).max(14).optional(),
  })
  .strict();

export const uploadListingVideoBodySchema = z
  .object({
    durationSeconds: z.coerce
      .number()
      .min(0)
      .max(120, 'Video duration cannot exceed 2 minutes (120 seconds)')
      .optional(),
  })
  .strict();

export const reorderListingImagesSchema = z
  .object({
    imageIds: z
      .array(z.string().uuid('Each imageId must be a valid UUID'))
      .min(1, 'imageIds cannot be empty')
      .max(15, 'Maximum 15 images allowed'),
    mainImageId: z
      .string()
      .uuid('mainImageId must be a valid UUID')
      .optional(),
  })
  .strict();

export type ReorderListingImagesInput = z.infer<
  typeof reorderListingImagesSchema
>;
