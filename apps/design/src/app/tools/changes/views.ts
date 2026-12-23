// @ts-nocheck -- it reads records, and there is no server to type them yet

import { view } from "react-fate";
import type { useView } from "react-fate";

import { PersonNameView } from "../../client/identity/views.ts";
import type {
  ChangeResult,
  DeployList,
  DeployResult,
  HomeFeed,
  Team,
  Viewer,
} from "../../records.ts";
import { IncidentBoardView } from "../jira/incidentViews.ts";
import { deployListId } from "./ids.ts";
import type { DeployScope } from "./ids.ts";

/** Who made a release or change, by the username the Changelog gives and their `Person` as a ref. */
const MAKER_FIELDS = { id: true, username: true, person: PersonNameView } as const;

/** A scope's releases, read in place: each release's own fields and people come with the list. */
export const DeployResultView = view<DeployResult>()({
  id: true,
  status: true,
  window: true,
  deploys: {
    items: {
      node: {
        id: true,
        service: true,
        kind: true,
        version: true,
        stage: true,
        state: true,
        ticket: true,
        summary: true,
        people: { items: { node: MAKER_FIELDS } },
        teams: true,
        startedAt: true,
        at: true,
        url: true,
      },
    },
  },
});

/** A scope's other changes, read in place. */
export const ChangeResultView = view<ChangeResult>()({
  id: true,
  status: true,
  window: true,
  truncated: true,
  changes: {
    items: {
      node: {
        id: true,
        kind: true,
        title: true,
        summary: true,
        username: true,
        person: PersonNameView,
        by: true,
        ticket: true,
        status: true,
        at: true,
        url: true,
      },
    },
  },
});

/** A scope's releases as `DeployResultView` reads them. */
export type DeployResultData = NonNullable<ReturnType<typeof useView<typeof DeployResultView>>>;

/** One release, as its row and lane read it. */
export type DeployData = DeployResultData["deploys"]["items"][number]["node"];

/** One change other than a release, as its lane reads it. */
export type ChangeData = NonNullable<
  ReturnType<typeof useView<typeof ChangeResultView>>
>["changes"]["items"][number]["node"];

/** A list of deploys: what the Deploys page and service and team pages show. */
export const DeployListView = view<DeployList>()({
  id: true,
  deploys: DeployResultView,
});

/** Releases and every other kind of change, for the Changes page, with the catalog's word on each service. */
export const ChangesPageView = view<DeployList>()({
  id: true,
  deploys: DeployResultView,
  changes: ChangeResultView,
  catalog: true,
});

export function changesPageRequest(scope: DeployScope) {
  return { deployList: { id: deployListId(scope), view: ChangesPageView } } as const;
}

export function deployListRequest(scope: DeployScope) {
  return { deployList: { id: deployListId(scope), view: DeployListView } } as const;
}

/** Releases people moved along across Cloudflare, for the homepage's Recent deploys. */
export const HomeDeploysView = view<HomeFeed>()({
  id: true,
  deploys: DeployResultView,
});

export const TeamDeploysView = view<Team>()({
  id: true,
  deploys: DeployResultView,
});

/** The viewer’s team and its services’ releases, for the homepage's Your services' deploys. */
export const HomeTeamDeploysView = view<Viewer>()({
  id: true,
  team: TeamDeploysView,
});

/** The viewer's own team, for the Changes scope switch's Your team. */
export const ChangesOwnTeamView = view<Team>()({
  id: true,
});

export const ChangesViewerTeamView = view<Viewer>()({
  id: true,
  team: ChangesOwnTeamView,
});

export const changesViewerTeamRequest = { viewer: { view: ChangesViewerTeamView } } as const;

/** Ongoing and recently resolved incidents, for the lines above the lanes and incident mode. */
export const ChangesIncidentsView = view<Viewer>()({
  id: true,
  incidents: IncidentBoardView,
});

export const changesIncidentsRequest = { viewer: { view: ChangesIncidentsView } } as const;
