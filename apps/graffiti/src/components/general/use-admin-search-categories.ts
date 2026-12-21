import { useSession } from '@graffiti/lib/client-only/providers/session';
import type { TAdminSearchResponse, TAdminSearchResultType } from '@graffiti/lib/types/admin/admin-search';
import { ADMIN_SEARCH_MAX_QUERY_LENGTH } from '@graffiti/lib/types/admin/admin-search';
import { isAdmin } from '@graffiti/lib/utils/is-admin';
import { extractInitials } from '@graffiti/lib/utils/recipient-formatter';

import type { LucideIcon } from 'lucide-react';
import { ArrowRightIcon, Building2Icon, FileTextIcon, UserIcon, UsersIcon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { PromptCategory, PromptItem } from './app-command-menu.types';

/**
 * The maximum number of results the admin search returns per resource type.
 */
const ADMIN_SEARCH_RESULTS_CAP = 5;

const ADMIN_GROUP_LABELS: Record<TAdminSearchResultType, string> = {
  document: 'Documents',
  user: 'Users',
  organisation: 'Organisations',
  team: 'Teams',
  recipient: 'Recipients',
};

const ADMIN_GROUP_ICONS: Record<TAdminSearchResultType, LucideIcon> = {
  document: FileTextIcon,
  user: UserIcon,
  organisation: Building2Icon,
  team: UsersIcon,
  recipient: UserIcon,
};

/**
 * Admin list pages which support prefilling their search from the URL, used
 * for the "View all results" links on capped groups. Teams have no admin
 * list page.
 */
const ADMIN_GROUP_LIST_PATHS: Partial<Record<TAdminSearchResultType, (_query: string) => string>> = {
  document: (query) => `/admin/documents?term=${encodeURIComponent(query)}`,
  user: (query) => `/admin/users?query=${encodeURIComponent(query)}`,
  organisation: (query) => `/admin/organisations?query=${encodeURIComponent(query)}`,
  recipient: (query) => `/admin/documents?term=${encodeURIComponent(`recipient:${query}`)}`,
};

export type UseAdminSearchCategoriesOptions = {
  /**
   * The trimmed, debounced search query.
   */
  query: string;
  open: boolean;
};

/**
 * The isolated admin portion of the command prompt: searches every admin
 * resource and maps the results to prompt categories marked as global.
 *
 * Returns no categories and never queries for non admin users. The admin
 * search route is additionally guarded server side.
 */
export const useAdminSearchCategories = ({ query, open }: UseAdminSearchCategoriesOptions) => {
  const { user } = useSession();

  const isUserAdmin = isAdmin(user);

  // Admin searches hit every resource table, so require a longer query unless
  // it is a number, which could be a resource ID of any length. Queries over
  // the endpoint's length limit are skipped entirely instead of being sent
  // and rejected.
  const hasValidAdminSearch =
    isUserAdmin && query.length <= ADMIN_SEARCH_MAX_QUERY_LENGTH && (query.length > 3 || /^\d+$/.test(query));

  const {
    data: adminSearchData,
    isFetching,
    isError,
  } = useAdminSearch({
    query,
    enabled: open && hasValidAdminSearch,
  });

  const categories = useMemo((): Array<PromptCategory> => {
    if (!hasValidAdminSearch || !adminSearchData) {
      return [];
    }

    return adminSearchData.groups.map((group) => {
      const isCapped = group.results.length >= ADMIN_SEARCH_RESULTS_CAP;
      const buildListPath = ADMIN_GROUP_LIST_PATHS[group.type];

      const items: Array<PromptItem> = group.results.map((result) => ({
        id: `admin-${group.type}-${result.value}`,
        label: result.label,
        sublabel: result.sublabel,
        path: result.path,
        icon: ADMIN_GROUP_ICONS[group.type],
        initials: group.type === 'user' || group.type === 'recipient' ? extractInitials(result.label) : undefined,
      }));

      // Capped groups link to the full admin list page with the search
      // prefilled so the cap is never a dead end.
      if (isCapped && buildListPath) {
        items.push({
          id: `admin-${group.type}-view-all`,
          label: 'View all results',
          path: buildListPath(query),
          icon: ArrowRightIcon,
        });
      }

      return {
        id: `admin-${group.type}`,
        label: ADMIN_GROUP_LABELS[group.type],
        items,
        count: group.results.length,
        chipCount: group.results.length,
        isCapped,
        isGlobal: true,
      };
    });
  }, [hasValidAdminSearch, adminSearchData, query]);

  return {
    isUserAdmin,
    categories,
    isFetching,
    isError,
  };
};

/**
 * `GET /api/admin/search`, keeping the last answer while the next one loads. A failed search is not retried:
 * retyping is the retry in a search-as-you-type flow.
 */
const useAdminSearch = ({ query, enabled }: { query: string; enabled: boolean }) => {
  const [data, setData] = useState<TAdminSearchResponse | null>(null);
  const [isFetching, setIsFetching] = useState(false);
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const controller = new AbortController();

    setIsFetching(true);

    fetch(`/api/admin/search?${new URLSearchParams({ query }).toString()}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Admin search failed with ${response.status}.`);
        }

        const result: TAdminSearchResponse = await response.json();

        setData(result);
        setIsError(false);
        setIsFetching(false);
      })
      .catch(() => {
        if (controller.signal.aborted) {
          return;
        }

        setIsError(true);
        setIsFetching(false);
      });

    return () => {
      controller.abort();
    };
  }, [query, enabled]);

  return {
    data,
    isFetching: enabled && isFetching,
    isError: enabled && isError,
  };
};
