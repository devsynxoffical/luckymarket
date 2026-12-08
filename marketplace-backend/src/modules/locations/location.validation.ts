import { z } from 'zod';

export const listLocationsQuerySchema = z.object({
  province: z.string().trim().max(80).optional(),
  district: z.string().trim().max(80).optional(),
  city: z.string().trim().max(80).optional(),
  q: z.string().trim().max(100).optional(),
});

export type ListLocationsQuery = z.infer<typeof listLocationsQuerySchema>;
