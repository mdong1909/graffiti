import { z } from 'zod';

const ZAdminSearchResultTypeSchema = z.enum(['document', 'user', 'organisation', 'team', 'recipient']);

const ZAdminSearchResultSchema = z.object({
  label: z.string(),
  sublabel: z.string().optional(),
  path: z.string(),
  value: z.string(),
});

export const ADMIN_SEARCH_MAX_QUERY_LENGTH = 100;

export const ZAdminSearchRequestSchema = z.object({
  query: z.string().trim().min(1).max(ADMIN_SEARCH_MAX_QUERY_LENGTH),
});

const ZAdminSearchResponseSchema = z.object({
  groups: z.array(
    z.object({
      type: ZAdminSearchResultTypeSchema,
      results: ZAdminSearchResultSchema.array(),
    }),
  ),
});

export type TAdminSearchResultType = z.infer<typeof ZAdminSearchResultTypeSchema>;

export type TAdminSearchResponse = z.infer<typeof ZAdminSearchResponseSchema>;
