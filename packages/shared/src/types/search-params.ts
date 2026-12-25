import { z } from "zod";

/**
 * Frontend schema used to parse search params from URL.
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
