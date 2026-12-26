import type { SearchFilterRef } from "./scope.ts";

/**
 * What every search result has. Plain data, so it can cross the network as JSON; an app extends
 * it with fields of its own (an avatar, matched lines of code).
 */
export interface SearchResultBase {
  /** Unique within its source. */
  id: string;
  title: string;
  /** What else says which result this is, one fact per entry: `["INC-12", "Open", "Avery Chen"]`. */
  subtitle?: string | ReadonlyArray<string> | undefined;
  /** A path on this site, or an absolute URL. */
  href: string;
}

/**
 * One source's answer: its results, or the service the viewer has to connect (or the host that
 * has to come online) before it can be searched.
 */
export type SearchResponse<
  Result extends SearchResultBase = SearchResultBase,
  Service extends string = string,
> =
  | {
      status: "ok";
      results: Array<Result>;
      /** How many matched, when `results` holds only some of them. */
      total?: number | undefined;
    }
  | { status: "unavailable"; service: Service };

/** What a source is asked. */
export interface SearchInput<User = unknown, Kind extends string = string> {
  /** Who's asking, as the app knows them. */
  user: User;
  /** Trimmed and never empty. */
  query: string;
  limit: number;
  /** What to narrow to: always one of the kinds the source takes. */
  filter: SearchFilterRef<Kind> | null;
}

/** A source of results, wherever it runs: a Worker, the browser, or a laptop the app reaches. */
export interface SearchSource<
  User = unknown,
  Kind extends string = string,
  Result extends SearchResultBase = SearchResultBase,
  Service extends string = string,
> {
  search: (input: SearchInput<User, Kind>) => Promise<SearchResponse<Result, Service>>;
}

/** Type-checks a source where it's written. */
export function defineSearchSource<
  User,
  Kind extends string,
  Result extends SearchResultBase,
  Service extends string,
>(source: SearchSource<User, Kind, Result, Service>): SearchSource<User, Kind, Result, Service> {
  return source;
}
