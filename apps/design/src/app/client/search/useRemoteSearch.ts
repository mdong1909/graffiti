// @ts-nocheck -- it reads records, and there is no server to type them yet

import { formatSearchFilter } from "@graffiti/shared/shell/search/index.ts";
import { useRemoteSearch as useShellRemoteSearch } from "@graffiti/shell/search/useRemoteSearch.ts";
import type { RemoteSearch as ShellRemoteSearch } from "@graffiti/shell/search/useRemoteSearch.ts";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { fetch } from "void/client";

import { isHiddenTool } from "../../shared/hidden-tools.ts";
import type { SearchFilterRef, SearchResponse, SearchScope } from "../../shared/search.ts";
import { remoteSearchSources } from "../../tools/registry.ts";
import type { RemoteSearchSource } from "../../tools/registry.ts";
import { useHiddenTools } from "../hiddenTools.ts";

/**
 * One source's results for `query`, as the search box and the editor's `@` both ask, narrowed
 * to `filter` when given (one of the kinds the source declares).
 */
export function searchSource(
  source: RemoteSearchSource,
  query: string,
  signal?: AbortSignal,
  filter: SearchFilterRef | null = null,
): Promise<SearchResponse> {
  return fetch("/api/search/[source]", {
    params: { source: source.id },
    query: filter ? { q: query, filter: formatSearchFilter(filter) } : { q: query },
    // VOID-WORKAROUND(exact-optional-props): Void's fetch types `signal` without undefined; pass it plainly once Void types optional options `?: T | undefined`.
    ...(signal !== undefined && { signal }),
  });
}

export type RemoteSearch = ShellRemoteSearch<RemoteSearchSource, SearchResponse>;

export type RemoteSearchGroup = RemoteSearch["groups"][number];

/**
 * Looks `query` (already trimmed) up in every remote search source through
 * `/api/search/[source]`, as `@graffiti/shared/shell/search/index.ts`'s `useRemoteSearch` does: each source on
 * its own, so results show as they arrive. With a `scope`, only the sources it searches, each
 * narrowed to its filter. A tool admins hid isn't searched.
 */
export function useRemoteSearch(query: string, scope: SearchScope | null = null): RemoteSearch {
  const hidden = useHiddenTools();
  return useShellRemoteSearch({
    query,
    scope,
    sources: remoteSearchSources().filter((source) => !isHiddenTool(hidden, source.tool.href)),
    search: (source, asked, filter, signal) => searchSource(source, asked, signal, filter),
  });
}
