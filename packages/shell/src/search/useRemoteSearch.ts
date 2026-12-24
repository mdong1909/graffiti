import {
  formatSearchFilter,
  parseSearchFilter,
  searchedSources,
} from "@graffiti/shared/shell/search/scope.ts";
import type {
  SearchFilterRef,
  SearchScope,
  SearchSourceInfo,
} from "@graffiti/shared/shell/search/scope.ts";
import type { SearchResponse, SearchResultBase } from "@graffiti/shared/shell/search/source.ts";
import { useDebouncedValue } from "@mantine/hooks";
import { useEffect, useEffectEvent, useState } from "react";

const DEBOUNCE_MS = 150;

export interface RemoteSearchGroup<Source, Response> {
  source: Source;
  response: Response;
}

export interface RemoteSearch<Source, Response> {
  /** Sources with something to show for the query, in the order `sources` lists them. */
  groups: Array<RemoteSearchGroup<Source, Response>>;
  /** True while any source has yet to answer for the current query. */
  loading: boolean;
  /** True when any source failed to answer the current query, so what's shown may be missing some. */
  failed: boolean;
  /** Asks again, as after the viewer connects a service. */
  refresh: () => void;
}

export interface RemoteSearchOptions<
  Source extends SearchSourceInfo<Kind>,
  Kind extends string,
  Result extends SearchResultBase,
  Service extends string,
> {
  /** Already trimmed. */
  query: string;
  scope: SearchScope<Kind> | null;
  /** Every source, in display order; the scope picks which are asked (`searchedSources`). */
  sources: ReadonlyArray<Source>;
  /** Asks one source, however the app reaches it: a route, a laptop, the browser. */
  search: (
    source: Source,
    query: string,
    filter: SearchFilterRef<Kind> | null,
    signal: AbortSignal,
  ) => Promise<SearchResponse<Result, Service>>;
  /** How long typing pauses before sources are asked. */
  debounceMs?: number | undefined;
}

/**
 * Looks the query up in every source the scope searches, each narrowed to its filter. Each
 * source is asked separately, so results show as they arrive, and keeps showing its last
 * results until the next ones land rather than flickering empty on every keystroke. A source
 * that fails drops out; the others are unaffected.
 */
export function useRemoteSearch<
  Source extends SearchSourceInfo<Kind>,
  Kind extends string,
  Result extends SearchResultBase,
  Service extends string,
>({
  query,
  scope,
  sources,
  search,
  debounceMs = DEBOUNCE_MS,
}: RemoteSearchOptions<Source, Kind, Result, Service>): RemoteSearch<
  Source,
  SearchResponse<Result, Service>
> {
  const [debounced] = useDebouncedValue(query, debounceMs);
  const source = scope?.source ?? null;
  const filter = scope?.filter ? formatSearchFilter(scope.filter) : "";
  const kinds = sources.flatMap((each) => each.filters);
  // Each source's latest answer and the query and filter it answers; `null` when it failed.
  const [answers, setAnswers] = useState<
    Record<string, { asked: string; response: SearchResponse<Result, Service> | null }>
  >({});
  const [refreshKey, setRefreshKey] = useState(0);
  // Reads the latest sources and `search`, so a new list or function each render doesn't ask again.
  const ask = useEffectEvent((controller: AbortController) => {
    const narrowed = parseSearchFilter(kinds, filter);
    const asked = `${debounced}\n${filter}`;
    for (const each of searchedSources(sources, { source, filter: narrowed })) {
      if (debounced.length < (each.minQueryLength ?? 1)) {
        continue;
      }
      const settle = (response: SearchResponse<Result, Service> | null) => {
        if (!controller.signal.aborted) {
          setAnswers((previous) => ({ ...previous, [each.id]: { asked, response } }));
        }
      };
      search(each, debounced, narrowed, controller.signal).then(settle, () => settle(null));
    }
  });

  useEffect(() => {
    const controller = new AbortController();
    ask(controller);
    return () => controller.abort();
  }, [debounced, refreshKey, source, filter]);

  const active = searchedSources(sources, {
    source,
    filter: parseSearchFilter(kinds, filter),
  }).filter((each) => query.length >= (each.minQueryLength ?? 1));
  const asked = `${query}\n${filter}`;
  const groups = active.flatMap((each) => {
    const response = answers[each.id]?.response;
    const hasRows = response && (response.status === "unavailable" || response.results.length > 0);
    return hasRows ? [{ source: each, response }] : [];
  });

  return {
    groups,
    loading: active.some((each) => answers[each.id]?.asked !== asked),
    failed: active.some(
      (each) => answers[each.id]?.asked === asked && answers[each.id]?.response === null,
    ),
    refresh: () => setRefreshKey((key) => key + 1),
  };
}
