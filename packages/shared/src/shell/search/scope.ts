/**
 * What search narrows to, and the sources a narrowed search runs on. Plain data and pure
 * functions, shared by the browser and the server. An app names its own filter kinds
 * (`"confluence-space"`, `"project"`) and passes them in as `Kind`.
 */

/** What a search narrows to, by kind and id: what an address carries. */
export interface SearchFilterRef<Kind extends string = string> {
  kind: Kind;
  id: string;
}

/** A filter with its name, for the chip that shows it ("Salt Documentation"). */
export interface SearchFilter<Kind extends string = string> extends SearchFilterRef<Kind> {
  label: string;
}

/**
 * What search narrows to: a source (its id, `wiki`), a filter inside it, or a filter alone, which
 * searches every source that takes its kind (a service's docs, code, and tickets at once).
 */
export type SearchScope<Kind extends string = string> =
  | { source: string; filter: SearchFilter<Kind> | null }
  | { source: null; filter: SearchFilter<Kind> };

/** What a source says about itself for narrowing: its id and the filter kinds it takes. */
export interface SearchSourceInfo<Kind extends string = string> {
  id: string;
  filters: ReadonlyArray<Kind>;
  /** Shorter queries aren't sent to it. */
  minQueryLength?: number | undefined;
}

/** A filter as an address writes it: `techdocs-site:component:default/salt`. */
export function formatSearchFilter({ kind, id }: SearchFilterRef): string {
  return `${kind}:${id}`;
}

/** The reverse of `formatSearchFilter`, for one of `kinds`; null for anything else. */
export function parseSearchFilter<Kind extends string>(
  kinds: ReadonlyArray<Kind>,
  value: string | null | undefined,
): SearchFilterRef<Kind> | null {
  const colon = value?.indexOf(":") ?? -1;
  if (!value || colon < 1) {
    return null;
  }
  const kind = kinds.find((each) => each === value.slice(0, colon));
  const id = value.slice(colon + 1).trim();
  return kind && id ? { kind, id } : null;
}

/**
 * The filter an address asks for (`techdocs-site:component:default/salt`), given the kinds a
 * source takes: null for none, or "refused" when it isn't one of them.
 */
export function acceptedFilter<Kind extends string>(
  accepts: ReadonlyArray<Kind>,
  value: string | null | undefined,
): SearchFilterRef<Kind> | null | "refused" {
  if (!value) {
    return null;
  }
  return parseSearchFilter(accepts, value) ?? "refused";
}

/**
 * The sources a scope searches: its own source, else every source that takes its filter's kind,
 * else all of them.
 */
export function searchedSources<Source extends SearchSourceInfo>(
  sources: ReadonlyArray<Source>,
  scope: { source: string | null; filter: { kind: string } | null } | null,
): Array<Source> {
  if (scope?.source) {
    return sources.filter((source) => source.id === scope.source);
  }
  const kind = scope?.filter?.kind;
  return kind
    ? sources.filter((source) => source.filters.some((each) => each === kind))
    : [...sources];
}

/**
 * What search starts narrowed to on a page: what the page declares, when some source searches
 * it, or else the source the page belongs to.
 */
export function pageSearchScope<Kind extends string>(
  sources: ReadonlyArray<SearchSourceInfo>,
  declared: SearchScope<Kind> | null | undefined,
  pageSource: string | null,
): SearchScope<Kind> | null {
  if (declared && searchedSources(sources, declared).length > 0) {
    return declared;
  }
  return pageSource ? { source: pageSource, filter: null } : null;
}

/**
 * One step wider: from a filter inside a source to the whole source, and from a source, or a
 * filter searched across every source, to everything.
 */
export function widenSearchScope<Kind extends string>(
  scope: SearchScope<Kind> | null,
): SearchScope<Kind> | null {
  return scope?.source && scope.filter ? { source: scope.source, filter: null } : null;
}

/** Whether two scopes narrow to the same thing; labels aside, as an address can't say them. */
export function sameSearchScope(a: SearchScope | null, b: SearchScope | null): boolean {
  return (
    a?.source === b?.source &&
    a?.filter?.kind === b?.filter?.kind &&
    a?.filter?.id === b?.filter?.id
  );
}
