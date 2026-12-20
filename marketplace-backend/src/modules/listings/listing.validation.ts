import { ListingCondition, ListingStatus } from '@prisma/client';
import { z } from 'zod';

const listingAttributeInputSchema = z
  .object({
    key: z.string().trim().min(1).max(50),
    value: z.string().trim().min(1).max(200),
  })
  .strict();

export const createListingSchema = z
  .object({
    categoryId: z.string().uuid('categoryId must be a valid UUID'),
    subcategoryId: z
      .string()
      .uuid('subcategoryId must be a valid UUID')
      .optional()
      .nullable(),
    locationId: z
      .string()
      .uuid('locationId must be a valid UUID')
      .optional()
      .nullable(),
    title: z.string().trim().min(3).max(120),
    description: z.string().trim().min(5).max(4000),
    price: z.coerce.number().min(0, 'Price cannot be negative').max(1000000000),
    condition: z
      .nativeEnum(ListingCondition)
      .optional()
      .default(ListingCondition.USED),
    isNegotiable: z.boolean().optional().default(false),
    province: z.string().trim().min(2).max(80),
    district: z.string().trim().min(2).max(80),
    area: z.string().trim().min(2).max(120),
    contactPhone: z.string().trim().min(7).max(20).optional().nullable(),
    whatsappPhone: z.string().trim().min(7).max(20).optional().nullable(),
    sameAsContactWhatsapp: z.boolean().optional().default(true),
    chatOnly: z.boolean().optional().default(false),
    hidePhone: z.boolean().optional().default(false),
    latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
    longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
    listingLanguage: z.enum(['en', 'ur']).optional().default('en'),
    titleUr: z.string().trim().max(120).optional().nullable(),
    descriptionUr: z.string().trim().max(4000).optional().nullable(),
    videoDurationSeconds: z.coerce
      .number()
      .int()
      .min(1)
      .max(300, 'Video duration cannot exceed 5 minutes (300 seconds)')
      .optional()
      .nullable(),
    announcementColor: z.coerce.number().int().optional().nullable(),
    attributes: z.array(listingAttributeInputSchema).max(25).optional(),
  })
  .strict();

export const updateListingSchema = z
  .object({
    categoryId: z.string().uuid('categoryId must be a valid UUID').optional(),
    subcategoryId: z
      .string()
      .uuid('subcategoryId must be a valid UUID')
      .optional()
      .nullable(),
    locationId: z
      .string()
      .uuid('locationId must be a valid UUID')
      .optional()
      .nullable(),
    title: z.string().trim().min(3).max(120).optional(),
    description: z.string().trim().min(5).max(4000).optional(),
    price: z.coerce
      .number()
      .min(0, 'Price cannot be negative')
      .max(1000000000)
      .optional(),
    condition: z.nativeEnum(ListingCondition).optional(),
    isNegotiable: z.boolean().optional(),
    province: z.string().trim().min(2).max(80).optional(),
    district: z.string().trim().min(2).max(80).optional(),
    area: z.string().trim().min(2).max(120).optional(),
    contactPhone: z.string().trim().min(7).max(20).optional().nullable(),
    whatsappPhone: z.string().trim().min(7).max(20).optional().nullable(),
    sameAsContactWhatsapp: z.boolean().optional(),
    chatOnly: z.boolean().optional(),
    hidePhone: z.boolean().optional(),
    latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
    longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
    listingLanguage: z.enum(['en', 'ur']).optional(),
    titleUr: z.string().trim().max(120).optional().nullable(),
    descriptionUr: z.string().trim().max(4000).optional().nullable(),
    videoDurationSeconds: z.coerce
      .number()
      .int()
      .min(1)
      .max(300, 'Video duration cannot exceed 5 minutes (300 seconds)')
      .optional()
      .nullable(),
    announcementColor: z.coerce.number().int().optional().nullable(),
    attributes: z.array(listingAttributeInputSchema).max(25).optional(),
  })
  .strict();

const booleanQuerySchema = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((val) => (typeof val === 'boolean' ? val : val === 'true'));

export const searchListingsQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  categoryId: z.string().uuid().optional(),
  categorySlug: z.string().trim().max(100).optional(),
  subcategoryId: z.string().uuid().optional(),
  province: z.string().trim().max(80).optional(),
  district: z.string().trim().max(80).optional(),
  area: z.string().trim().max(120).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  condition: z.nativeEnum(ListingCondition).optional(),
  showSold: booleanQuerySchema.optional().default(false),
  featured: booleanQuerySchema.optional(),
  sort: z
    .enum(['newest', 'price_asc', 'price_desc', 'featured'])
    .optional()
    .default('newest'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

export const myListingsQuerySchema = z.object({
  status: z.nativeEnum(ListingStatus).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

export type CreateListingInput = z.infer<typeof createListingSchema>;
export type UpdateListingInput = z.infer<typeof updateListingSchema>;
export type SearchListingsQuery = z.infer<typeof searchListingsQuerySchema>;
export type MyListingsQuery = z.infer<typeof myListingsQuerySchema>;
