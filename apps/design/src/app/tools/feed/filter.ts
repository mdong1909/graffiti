import type { ListScope } from "@graffiti/ui/ScopeSwitch";

import type { FeedSourceDefinition } from "./defineFeedSource.ts";
import { FEED_SOURCE_LIST, feedSource, orderFeedSources } from "./feedSources.ts";

/*
 * What /feed and `cfi graffiti feed` filter by, written in /feed's address: whose activity, and
 * which sources. The sources are the registry's (`feedSources.ts`), in the Sources menu's order.
 */

/** A feed source's id, as `?source=` writes it. */
export type FeedSourceId = string;

/** Every source's id, in the menu's order. */
const SOURCE_IDS: ReadonlyArray<FeedSourceId> = FEED_SOURCE_LIST.map((source) => source.id);

export function isFeedSource(value: string): value is FeedSourceId {
  return feedSource(value) !== null;
}

/** Whose activity /feed shows: everyone's, one person's, or a team's. */
export type FeedScope =
  | { kind: "everyone" }
  | { kind: "person"; username: string }
  | { kind: "team"; slug: string };

/** What /feed shows: whose activity, and from which sources (every source when empty). */
export type FeedFilter = { scope: FeedScope; sources: Array<FeedSourceId> };

export const EMPTY_FEED_FILTER: FeedFilter = { scope: { kind: "everyone" }, sources: [] };

const NAME = /^[a-z0-9][a-z0-9._-]{0,99}$/;

/**
 * The filter in /feed's address: `?person=jdoe` or `?team=workers` (a person wins if both are
 * there), and `source=news,jira`. Anything it doesn't know is dropped, so a mangled link shows
 * everything rather than nothing.
 */
export function parseFeedFilter(search: string): FeedFilter {
  const params = new URLSearchParams(search);
  const person = params.get("person")?.trim().toLowerCase().replace(/^~/, "") ?? "";
  const team = params.get("team")?.trim().toLowerCase().replace(/^\+/, "") ?? "";
  const scope: FeedScope = NAME.test(person)
    ? { kind: "person", username: person }
    : NAME.test(team)
      ? { kind: "team", slug: team }
      : { kind: "everyone" };
  const named = new Set((params.get("source") ?? "").split(",").map((value) => value.trim()));
  return { scope, sources: SOURCE_IDS.filter((id) => named.has(id)) };
}

/** The address's query for `filter`, written one way, `""` for everything. */
export function feedQuery(filter: FeedFilter): string {
  const params = new URLSearchParams();
  if (filter.scope.kind === "person") {
    params.set("person", filter.scope.username);
  } else if (filter.scope.kind === "team") {
    params.set("team", filter.scope.slug);
  }
  const sources = SOURCE_IDS.filter((id) => filter.sources.includes(id));
  if (sources.length > 0) {
    params.set("source", sources.join(","));
  }
  return params.toString().replaceAll("%2C", ",");
}

/** Where /feed with `filter` lives. */
export function feedHref(filter: FeedFilter): "/feed" | `/feed?${string}` {
  const query = feedQuery(filter);
  return query ? `/feed?${query}` : "/feed";
}

/**
 * The sources a filter offers (`offered` in each source's definition): for everyone, all but those
 * read per person or team; for a person, all but those no one person does, like incidents, or
 * only a team has, like alerts; for a team, all but those no one person does.
 */
export function offeredSources(scope: FeedScope): Array<FeedSourceId> {
  const left: ReadonlyArray<FeedSourceDefinition["offered"]> =
    scope.kind === "everyone"
      ? ["person-or-team", "team"]
      : scope.kind === "person"
        ? ["everyone", "team"]
        : ["everyone"];
  return FEED_SOURCE_LIST.flatMap((source) => (left.includes(source.offered) ? [] : [source.id]));
}

/** A source as /feed's source marks list it. */
export type FeedSourceChoice = {
  id: FeedSourceId;
  label: string;
  group: string;
};

/**
 * The sources /feed's marks offer for `scope`: only those it can show, so every mark works.
 * Those read per person (wiki, Jira) show for a person or a team, but not for everyone or for an
 * org (whose `perPerson` is false, since Backstage lists no members of its own); those no one
 * person does (incidents) don't show for a person.
 */
export function sourceChoices(scope: FeedScope, perPerson: boolean): Array<FeedSourceChoice> {
  const offered = offeredSources(scope);
  return orderFeedSources(FEED_SOURCE_LIST).flatMap((source) =>
    offered.includes(source.id) && (perPerson || source.offered !== "person-or-team")
      ? [{ id: source.id, label: source.label(), group: source.group }]
      : [],
  );
}

/** Whose activity it is, as a phrase: "from VoidZero", with the handle until the name loads. */
function whose(scope: FeedScope, name: string | null): string {
  if (scope.kind === "everyone") {
    return "across the company";
  }
  return `from ${name ?? (scope.kind === "person" ? `~${scope.username}` : `+${scope.slug}`)}`;
}

/** What /feed says when a filter matches nothing: "Nothing from Ada Park in the last 2 weeks." */
export function feedEmptyNote(filter: FeedFilter, name: string | null): string {
  if (filter.sources.length > 0) {
    return "Nothing from these sources in the last 2 weeks.";
  }
  return `Nothing ${whose(filter.scope, name)} in the last 2 weeks.`;
}

/** Who You and Your team are on the scope switch, once the viewer's record has loaded. */
export type OwnScopes = { username: string | null; team: string | null };

/** Which of the switch's scopes `scope` is, or null for someone else's activity. */
export function switchScope(scope: FeedScope, own: OwnScopes): ListScope | null {
  if (scope.kind === "everyone") {
    return "all";
  }
  if (scope.kind === "person") {
    return scope.username === own.username ? "you" : null;
  }
  return scope.slug === own.team ? "team" : null;
}

/** The feed scope a switch choice means, or null when the viewer has none for it (no team). */
export function feedScopeFor(choice: ListScope, own: OwnScopes): FeedScope | null {
  if (choice === "all") {
    return { kind: "everyone" };
  }
  if (choice === "you") {
    return own.username ? { kind: "person", username: own.username } : null;
  }
  return own.team ? { kind: "team", slug: own.team } : null;
}
