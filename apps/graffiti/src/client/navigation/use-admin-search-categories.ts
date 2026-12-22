import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type {
  TAdminSearchResponse,
  TAdminSearchResultType,
} from "@graffiti/shared/types/admin/admin-search.ts";
import { ADMIN_SEARCH_MAX_QUERY_LENGTH } from "@graffiti/shared/types/admin/admin-search.ts";
import { extractInitials } from "@graffiti/shared/utils/recipient-formatter.ts";
import { useSession } from "@graffiti/ui/providers/session";
import { ArrowRightIcon, FileTextIcon, UserIcon, UsersIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useEffect, useMemo, useState } from "react";

import type { PromptCategory, PromptItem } from "./app-command-menu.types";

/**
 * The maximum number of results the admin search returns per resource type.
 */
const ADMIN_SEARCH_RESULTS_CAP = 5;

const ADMIN_GROUP_LABELS: Record<TAdminSearchResultType, string> = {
  document: "Documents",
  user: "Users",
  team: "Teams",
  recipient: "Recipients",
};

const ADMIN_GROUP_ICONS: Record<TAdminSearchResultType, Icon> = {
  document: FileTextIcon,
  user: UserIcon,
  team: UsersIcon,
  recipient: UserIcon,
};

/**
 * Admin list pages which support prefilling their search from the URL, used
 * for the "View all results" links on capped groups.
 */
const ADMIN_GROUP_LIST_PATHS: Partial<Record<TAdminSearchResultType, (_query: string) => string>> =
  {
    document: (query) => `/admin/documents?term=${encodeURIComponent(query)}`,
    user: (query) => `/admin/users?query=${encodeURIComponent(query)}`,
    team: (query) => `/admin/teams?query=${encodeURIComponent(query)}`,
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
  const { teams } = useSession();

  const isUserAdmin = teams.some((team) => hasPermission(team.currentTeamRole, "site.manage"));

  // Admin searches hit every resource table, so require a longer query unless
  // it is a number, which could be a resource ID of any length. Queries over
  // the endpoint's length limit are skipped entirely instead of being sent
  // and rejected.
  const hasValidAdminSearch =
    isUserAdmin &&
    query.length <= ADMIN_SEARCH_MAX_QUERY_LENGTH &&
    (query.length > 3 || /^\d+$/.test(query));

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
        initials:
          group.type === "user" || group.type === "recipient"
            ? extractInitials(result.label)
            : undefined,
      }));

      // Capped groups link to the full admin list page with the search
      // prefilled so the cap is never a dead end.
      if (isCapped && buildListPath) {
        items.push({
          id: `admin-${group.type}-view-all`,
          label: "View all results",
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
  const [settledQuery, setSettledQuery] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const controller = new AbortController();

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
        setSettledQuery(query);
      })
      .catch(() => {
        if (controller.signal.aborted) {
          return;
        }

        setIsError(true);
        setSettledQuery(query);
      });

    return () => {
      controller.abort();
    };
  }, [query, enabled]);

  return {
    data,
    isFetching: enabled && settledQuery !== query,
    isError: enabled && isError,
  };
};
