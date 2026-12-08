import { z } from 'zod';

export const createPackageSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    description: z.string().trim().max(500).optional().nullable(),
    price: z.coerce.number().min(0).max(1000000),
    durationDays: z.coerce.number().int().min(1).max(365),
    maxListings: z.coerce.number().int().min(1).max(1000).optional().default(1),
    isFeatured: z.boolean().optional().default(false),
    isActive: z.boolean().optional().default(true),
  })
  .strict();

export const updatePackageSchema = createPackageSchema.partial().strict();

export type CreatePackageInput = z.infer<typeof createPackageSchema>;
export type UpdatePackageInput = z.infer<typeof updatePackageSchema>;
