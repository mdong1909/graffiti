import { ZUrlSearchParamsSchema } from "@graffiti/shared/types/search-params.ts";

const ZPageSearchParamsSchema = ZUrlSearchParamsSchema.pick({
  page: true,
  perPage: true,
});

/**
 * The page and page size of an admin document table, from the page's query: the same for the loader that
 * prefetches the first page and the table that reads it.
 */
export const parseAdminDocumentsSearchParams = (searchParams: URLSearchParams) =>
  ZPageSearchParamsSchema.parse(Object.fromEntries(searchParams));
