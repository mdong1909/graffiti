import { useRouter } from '@void/react';
import type { Href } from 'void/routes';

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
    const init = typeof next === 'function' ? next(new URLSearchParams(router.query)) : next;
    const query = new URLSearchParams(init).toString();

    // The path is the current page's, which typed routes cannot know here.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    await router.visit(`${router.path}${query ? `?${query}` : ''}` as Href, options);
  };

  return [router.query, setSearchParams];
};
