import { z } from 'zod';

export const ZSearchDocumentRequestSchema = z.object({
  query: z.string().trim().min(1).max(1024),
});

export const ZSearchDocumentResponseSchema = z
  .object({
    title: z.string(),
    path: z.string(),
    value: z.string(),
  })
  .array();
