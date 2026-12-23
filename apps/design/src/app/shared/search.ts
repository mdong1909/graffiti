import { parseSearchFilter as parseSearchFilterOf } from "@graffiti/shared/shell/search/index.ts";
import type {
  SearchFilter as ShellSearchFilter,
  SearchFilterRef as ShellSearchFilterRef,
  SearchInput as ShellSearchInput,
  SearchResponse as ShellSearchResponse,
  SearchResultBase,
  SearchScope as ShellSearchScope,
  SearchSource as ShellSearchSource,
} from "@graffiti/shared/shell/search/index.ts";
import type { AuthUser } from "void/auth";

import type { PromptedServiceId } from "./access-services.ts";

/**
 * One row in the search dropdown. Plain data, so it can cross the network as JSON. Its `href`
 * is a path on this site, or an absolute URL that opens in a new tab; typed route URLs don't
 * survive JSON, so it's a plain string.
 */
export interface SearchResult extends SearchResultBase {
  /**
   * What the result is, so the row shows the shared person or team avatar in place of the
   * source's icon. A person's photo falls back to their initials.
   */
  entity?:
    | { type: "user"; email: string }
    | {
        type: "team";
        slug?: string;
        /** Set when someone on the team uploaded an icon. */
        iconVersion?: string | null;
        /** Who leads the team, shown under its name. */
        lead?: { name: string; email: string | null } | null;
      }
    | {
        /** Software from the catalog, drawn with its icon (`ServiceIcon`). */
        type: "service";
        kind: string;
        serviceType: string | null;
        tags: Array<string>;
      }
    | undefined;
  /** Lines of code the result matched, drawn under its title with each match marked. */
  code?: SearchCode | undefined;
}

/** A few lines of one file, numbered, with the parts that matched marked. */
export interface SearchCode {
  /** The file's path, which picks the language its lines are highlighted as. */
  path: string;
  lines: Array<{
    number: number;
    text: string;
    /** UTF-16 offsets into `text`. */
    marks: Array<{ start: number; end: number }>;
  }>;
}

/** A source's results, or the Access service the viewer has to connect before it's searched. */
export type SearchResponse = ShellSearchResponse<SearchResult, PromptedServiceId>;

/**
 * The kinds of filter search can narrow to: a Confluence space (its key), a TechDocs site or a
 * service (its catalog entity, `component:default/salt`), a repository (its full name,
 * `gitlab.example.com/group/project`), or a Jira project (its key). A tool's `search.filters`
 * says which it takes.
 */
/** The longest query `/search` runs; it cuts what's past it. */
export const MAX_SEARCH_QUERY_LENGTH = 100;

export const SEARCH_FILTER_KINDS = [
  "confluence-space",
  "techdocs-site",
  "code-repository",
  "jira-project",
  "service",
] as const;

export type SearchFilterKind = (typeof SEARCH_FILTER_KINDS)[number];

/**
 * The tool each kind of filter is about, by folder name: a filter searched across every source
 * that takes it, with no source of its own, wears that tool's mark.
 */
export const SEARCH_FILTER_TOOLS: Record<SearchFilterKind, string> = {
  "confluence-space": "wiki",
  "techdocs-site": "wiki",
  "code-repository": "code",
  "jira-project": "tickets",
  service: "services",
};

/** What a search narrows to, by kind and id: what an address carries. */
export type SearchFilterRef = ShellSearchFilterRef<SearchFilterKind>;

/** A filter with its name, for the chip that shows it ("Salt Documentation"). */
export type SearchFilter = ShellSearchFilter<SearchFilterKind>;

/**
 * What search narrows to on a page, declared through `usePageHead({ searchScope })`: a source
 * (the tool's folder name, `wiki`), a filter inside it, or a filter alone, which searches every
 * source that takes its kind (a service's docs, code, deploys, and tickets). Without one, search
 * narrows to the tool the page belongs to.
 */
export type SearchScope = ShellSearchScope<SearchFilterKind>;

/**
 * `formatSearchFilter` writes a filter as an address does (`techdocs-site:component:default/salt`);
 * `acceptedFilter` reads one from an address, given the kinds a tool's `search.filters` takes.
 */

/** The reverse of `formatSearchFilter`, for one of Graffiti's kinds; null for anything else. */
export function parseSearchFilter(value: string | null | undefined): SearchFilterRef | null {
  return parseSearchFilterOf(SEARCH_FILTER_KINDS, value);
}

/** What a source is asked; its filter is always one of the kinds its tool's `search.filters` names. */
export type SearchInput = ShellSearchInput<AuthUser, SearchFilterKind>;

/** Names a filter by id for its chip; null when the viewer can't see it. */
export type SearchFilterLabel = (input: { user: AuthUser; id: string }) => Promise<string | null>;

export type SearchSource = ShellSearchSource<
  AuthUser,
  SearchFilterKind,
  SearchResult,
  PromptedServiceId
>;

/**
 * Identity helper that type-checks a search source in `src/tools/<slug>/search.server.ts`.
 * The tool's `tool.ts` must also set `search` so the search box knows to query it.
 */
export function defineSearchSource(source: SearchSource): SearchSource {
  return source;
}
