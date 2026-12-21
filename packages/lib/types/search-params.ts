import { z } from 'zod';

export const DATE_RANGES = ['last30days', 'last90days', 'lastYear', 'allTime'] as const;

export type DateRange = (typeof DATE_RANGES)[number];

/**
 * Backend only schema is used for find search params.
 *
 * Does not catch, because TRPC Open API won't allow catches as a type.
 *
 * Keep this and `ZUrlSearchParamsSchema` in sync.
 */
export const ZFindSearchParamsSchema = z.object({
  query: z.string().describe('The search query.').optional(),
  page: z.coerce.number().min(1).describe('The pagination page number, starts at 1.').optional(),
  perPage: z.coerce.number().min(1).describe('The number of items per page.').max(100).optional(),
});

/**
 * Frontend schema used to parse search params from URL.
 *
 * Keep this and `ZFindSearchParamsSchema` in sync.
 */
export const ZUrlSearchParamsSchema = z.object({
  query: z
    .string()
    .optional()
    .catch(() => undefined),
  page: z.coerce
    .number()
    .min(1)
    .optional()
    .catch(() => undefined),
  perPage: z.coerce
    .number()
    .min(1)
    .max(100)
    .optional()
    .catch(() => undefined),
});

// Can't infer generics from Zod.
export type FindResultResponse<T> = {
  data: T extends Array<unknown> ? T : Array<T>;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
};
