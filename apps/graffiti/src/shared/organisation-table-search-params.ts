import { ZUrlSearchParamsSchema } from '@graffiti/lib/types/search-params';

type SearchParamsSource = URLSearchParams | Record<string, string | undefined>;

/**
 * The search, page and page size of an organisation settings table, read the same way by the page's loader and by
 * the table, so the table asks for exactly what the loader prefetched.
 */
export const parseOrganisationTableSearchParams = (searchParams: SearchParamsSource) => {
  const entries = searchParams instanceof URLSearchParams ? Object.fromEntries(searchParams) : searchParams;

  const { query, page, perPage } = ZUrlSearchParamsSchema.parse(entries);

  return {
    query,
    page,
    perPage,
  };
};
