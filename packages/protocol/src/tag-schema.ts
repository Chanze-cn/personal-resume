import { z } from 'zod';

export const TagCategorySchema = z.enum(['role', 'style', 'stage']);
export const TagSchema = z
  .object({
    id: z.string().regex(/^(role|style|stage|user):[a-z0-9_-]+$/),
    category: TagCategorySchema,
    nameZh: z.string().min(1).max(80),
    nameEn: z.string().min(1).max(80),
    color: z.string().regex(/^#[0-9a-f]{6}$/i),
  })
  .strict();

export type Tag = z.infer<typeof TagSchema>;
