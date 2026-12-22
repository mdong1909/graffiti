import { useRouter } from "@void/react";

import { toHref } from "./href";

type SearchParamsInit = URLSearchParams | Record<string, string>;

type SetSearchParamsOptions = {
  replace?: boolean;
  preserveScroll?: boolean;
};

type SetSearchParams = (
  next: SearchParamsInit | ((previous: URLSearchParams) => SearchParamsInit),
  options?: SetSearchParamsOptions,
) => Promise<void>;

/**
 * The current query as `URLSearchParams`, and a setter that navigates to the same path with a new
 * query, which reloads the page's data as a React Router `setSearchParams` did.
 */
export const useSearchParams = (): [URLSearchParams, SetSearchParams] => {
  const router = useRouter();

  const setSearchParams: SetSearchParams = async (next, options) => {
    const init = typeof next === "function" ? next(new URLSearchParams(router.query)) : next;
    const query = new URLSearchParams(init).toString();

    await router.visit(toHref(`${router.path}${query ? `?${query}` : ""}`), options);
  };

  return [router.query, setSearchParams];
};
