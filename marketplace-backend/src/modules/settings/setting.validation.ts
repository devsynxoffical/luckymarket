import { z } from 'zod';

export const upsertAppSettingSchema = z
  .object({
    value: z.record(z.unknown()),
    description: z.string().trim().max(300).optional(),
  })
  .strict();

export type UpsertAppSettingInput = z.infer<typeof upsertAppSettingSchema>;
