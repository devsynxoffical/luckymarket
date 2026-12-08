import { z } from 'zod';

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const createCategorySchema = z
  .object({
    parentId: z.string().uuid('parentId must be a valid UUID').optional().nullable(),
    name: z.string().trim().min(2).max(80),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(slugRegex, 'Slug must be lowercase alphanumeric with hyphens')
      .max(100),
    iconName: z.string().trim().max(80).optional().nullable(),
    imageUrl: z.string().trim().url().max(500).optional().nullable(),
    sortOrder: z.coerce.number().int().min(0).max(10000).optional().default(0),
    isActive: z.boolean().optional().default(true),
  })
  .strict();

export const updateCategorySchema = z
  .object({
    parentId: z.string().uuid('parentId must be a valid UUID').optional().nullable(),
    name: z.string().trim().min(2).max(80).optional(),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(slugRegex, 'Slug must be lowercase alphanumeric with hyphens')
      .max(100)
      .optional(),
    iconName: z.string().trim().max(80).optional().nullable(),
    imageUrl: z.string().trim().url().max(500).optional().nullable(),
    sortOrder: z.coerce.number().int().min(0).max(10000).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
