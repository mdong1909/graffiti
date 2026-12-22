import { ZUrlSearchParamsSchema } from "@graffiti/shared/types/search-params.ts";

type SearchParamsSource = URLSearchParams | Record<string, string | undefined>;

/**
 * The search, page and page size of a team settings table, read the same way by the page's loader and by
 * the table, so the table asks for exactly what the loader prefetched.
 */
export const parseTeamTableSearchParams = (searchParams: SearchParamsSource) => {
  const entries =
    searchParams instanceof URLSearchParams ? Object.fromEntries(searchParams) : searchParams;

  const { query, page, perPage } = ZUrlSearchParamsSchema.parse(entries);

  return {
    query,
    page,
    perPage,
  };
};
