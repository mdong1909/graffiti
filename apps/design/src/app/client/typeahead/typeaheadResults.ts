import type { SearchResponse, SearchResult } from "../../shared/search.ts";
import { getUserProfileHref } from "../../shared/user.ts";
import type { RemoteSearchSource } from "../../tools/registry.ts";
import type { CirclePerson, CircleTeam, PeopleCircle } from "./peopleCircle.ts";
import { rankTypeahead } from "./rankTypeahead.ts";

/** The sources the circle answers for before the server does. */
export type TypeaheadSourceId = "people" | "teams";

/** At most this many of the circle's matches per source, leaving room for the server's. */
const LOCAL_LIMIT = 5;

/** A person in the circle as the People source returns them, so the two fold together. */
export function circlePersonResult(person: CirclePerson): SearchResult | null {
  const href = getUserProfileHref({ email: person.email });
  if (!href) {
    return null;
  }
  return {
    id: person.email.toLowerCase(),
    title: person.name,
    subtitle: [person.title, person.team].filter((fact): fact is string => Boolean(fact)),
    href,
    entity: { type: "user", email: person.email },
  };
}

/** A team in the circle as the Teams source returns it. */
export function circleTeamResult(team: CircleTeam): SearchResult {
  const href = `/+${encodeURIComponent(team.id)}`;
  return {
    id: href,
    title: team.name,
    subtitle: "Team",
    href,
    entity: { type: "team", slug: team.id, iconVersion: team.iconVersion, lead: team.lead },
  };
}

/** The circle's matches for `query` as one source's results, closest first. */
export function localResults(
  circle: PeopleCircle,
  source: TypeaheadSourceId,
  query: string,
  limit = LOCAL_LIMIT,
): Array<SearchResult> {
  const results =
    source === "people"
      ? rankTypeahead(query, circle.people).flatMap((person) => circlePersonResult(person) ?? [])
      : rankTypeahead(query, circle.teams).map(circleTeamResult);
  return results.slice(0, limit);
}

/**
 * One source's rows once the server answers: the circle's first, in their places, each replaced
 * by the server's copy when it has one (a fuller subtitle), then the server's others.
 */
export function mergeResults(
  local: ReadonlyArray<SearchResult>,
  remote: ReadonlyArray<SearchResult>,
): Array<SearchResult> {
  const remoteById = new Map(remote.map((result) => [result.id, result]));
  const localIds = new Set(local.map((result) => result.id));
  return [
    ...local.map((result) => remoteById.get(result.id) ?? result),
    ...remote.filter((result) => !localIds.has(result.id)),
  ];
}

export interface TypeaheadGroup<Source extends { id: string } = RemoteSearchSource> {
  source: Source;
  response: SearchResponse;
}

/** Whether a source is one the circle answers for. */
export function isTypeaheadSource(id: string): id is TypeaheadSourceId {
  return id === "people" || id === "teams";
}

/** The circle's matches for each of `sources` it answers for, as search groups. */
export function localGroups<Source extends { id: string }>(
  circle: PeopleCircle,
  sources: ReadonlyArray<Source>,
  query: string,
): Array<TypeaheadGroup<Source>> {
  return sources.flatMap((source) => {
    if (!isTypeaheadSource(source.id)) {
      return [];
    }
    const results = localResults(circle, source.id, query);
    return results.length > 0 ? [{ source, response: { status: "ok", results } }] : [];
  });
}

/** Each source's server answer with the circle's rows in front (`mergeResults`). */
export function mergeGroups<Source extends { id: string }>(
  local: ReadonlyArray<TypeaheadGroup<Source>>,
  remote: ReadonlyArray<TypeaheadGroup<Source>>,
): Array<TypeaheadGroup<Source>> {
  const localBySource = new Map(local.map((group) => [group.source.id, group]));
  const merged = remote.map((group): TypeaheadGroup<Source> => {
    const mine = localBySource.get(group.source.id);
    if (!mine || mine.response.status !== "ok") {
      return group;
    }
    // A source that fails or wants connecting still has what the circle found.
    const theirs = group.response.status === "ok" ? group.response.results : [];
    return {
      source: group.source,
      response: { status: "ok", results: mergeResults(mine.response.results, theirs) },
    };
  });
  const remoteIds = new Set(remote.map((group) => group.source.id));
  return [...local.filter((group) => !remoteIds.has(group.source.id)), ...merged];
}
