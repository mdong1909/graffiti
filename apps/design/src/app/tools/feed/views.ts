// @ts-nocheck -- it reads records, and there is no server to type them yet

import { definePageRequests } from "@graffiti/shared/fate/pageRequests.ts";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { view } from "react-fate";

import { FeedLinesView } from "../../client/identity/views.ts";
import type { HomeFeed, Person, Team, Viewer } from "../../records.ts";
import type { FeedScope } from "./filter.ts";

/**
 * The company-wide feed: every feed source's company lines, from the viewer's live shard of
 * `HomeFeed`. The header's ticker, the homepage's Activity panel, and /feed all read it, so they
 * share one request.
 */
export const FeedView = view<HomeFeed>()({
  id: true,
  sources: { items: { node: FeedLinesView } },
});

/** The feed's request, from the root that picks the viewer's shard. */
export const feedRequest = { homeFeed: { view: FeedView } } as const;

/** Who a person filter names, for the pill after the scope switch. */
export const FeedPersonView = view<Person>()({
  id: true,
  name: true,
});

/** What a team filter needs: its name, whether it's an org, and everyone under it. */
export const FeedTeamView = view<Team>()({
  id: true,
  name: true,
  type: true,
  feedScope: true,
});

/** The person a person filter names. */
export function feedPersonRequest(username: string) {
  return { person: { id: username, view: FeedPersonView } } as const;
}

/** The team or org a team filter names, with everyone under it. */
export function feedTeamRequest(slug: string) {
  return { team: { id: slug, view: FeedTeamView } } as const;
}

/** The viewer's own team, for the scope switch's Your team. */
export const FeedOwnTeamView = view<Team>()({
  id: true,
});

/** Who You and Your team are on /feed's scope switch. */
export const FeedViewerScopeView = view<Viewer>()({
  id: true,
  person: FeedPersonView,
  team: FeedOwnTeamView,
});

export const feedViewerScopeRequest = { viewer: { view: FeedViewerScopeView } } as const;

/**
 * Everything /feed reads for a filter's scope, for its loader and the prefetch on links to it:
 * the feed, who the viewer is for its switch, and the person or team the filter names.
 */
export const feedPageRequests = definePageRequests((scope: FeedScope) => ({
  feed: feedRequest,
  viewerScope: feedViewerScopeRequest,
  person: scope.kind === "person" ? feedPersonRequest(scope.username) : null,
  team: scope.kind === "team" ? feedTeamRequest(scope.slug) : null,
}));
