import { z } from 'zod';

export const createConversationSchema = z
  .object({
    listingId: z.string().uuid('listingId must be a valid UUID'),
  })
  .strict();

export const listConversationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type ListConversationsQuery = z.infer<
  typeof listConversationsQuerySchema
>;
