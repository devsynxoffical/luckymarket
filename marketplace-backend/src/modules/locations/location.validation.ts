import { z } from 'zod';

export const listLocationsQuerySchema = z.object({
  province: z.string().trim().max(80).optional(),
  district: z.string().trim().max(80).optional(),
  city: z.string().trim().max(80).optional(),
  q: z.string().trim().max(100).optional(),
});

export const createLocationSchema = z
  .object({
    province: z.string().trim().min(2).max(80),
    district: z.string().trim().min(2).max(80),
    city: z.string().trim().min(2).max(80),
    area: z.string().trim().min(2).max(120),
    latitude: z.coerce.number().min(-90).max(90),
    longitude: z.coerce.number().min(-180).max(180),
    isActive: z.boolean().optional().default(true),
  })
  .strict();

export const updateLocationSchema = z
  .object({
    province: z.string().trim().min(2).max(80).optional(),
    district: z.string().trim().min(2).max(80).optional(),
    city: z.string().trim().min(2).max(80).optional(),
    area: z.string().trim().min(2).max(120).optional(),
    latitude: z.coerce.number().min(-90).max(90).optional(),
    longitude: z.coerce.number().min(-180).max(180).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export type ListLocationsQuery = z.infer<typeof listLocationsQuerySchema>;
export type CreateLocationInput = z.infer<typeof createLocationSchema>;
export type UpdateLocationInput = z.infer<typeof updateLocationSchema>;
