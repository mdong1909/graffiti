// @ts-nocheck -- it reads records, and there is no server to type them yet

import { clientOnly, definePageRequests } from "@graffiti/shared/fate/pageRequests.ts";
import { formatCatalogRef } from "@graffiti/shared/people/backstage.ts";
import type { CatalogRef } from "@graffiti/shared/people/backstage.ts";
import { view } from "react-fate";

import { OnCallListField, OnCallView } from "../../client/catalog/views.ts";
import {
  PersonRowView,
  TeamAvatarView,
  TeamNameView,
  TeamRowView,
} from "../../client/identity/views.ts";
import type {
  CatalogEntity,
  CatalogEntityItem,
  CatalogEntitySummary,
  Team,
  TeamSummary,
  Viewer,
} from "../../records.ts";
import { deployListRequest } from "../changes/views.ts";
import { ComponentIncidentsView } from "../jira/incidentViews.ts";

/** One entity in a list: its name, kind, type and what it's for. */
export const CatalogEntityRowView = view<CatalogEntitySummary>()({
  id: true,
  kind: true,
  name: true,
  type: true,
  tags: true,
  description: true,
  lifecycle: true,
  href: true,
});

/** Entities as a list field (`dependsOn`, `parts`); read it with `useListView`. */
export const CatalogEntityListView = { items: { node: CatalogEntityRowView } };

/** Everything a service page shows except the slower parts it loads after: impact and the API reference. */
export const ServicePageView = view<CatalogEntity>()({
  id: true,
  kind: true,
  namespace: true,
  slug: true,
  name: true,
  type: true,
  tags: true,
  description: true,
  lifecycle: true,
  links: true,
  url: true,
  sourceUrl: true,
  editUrl: true,
  docsHref: true,
  availabilityTier: true,
  fips: true,
  runbookUrl: true,
  jira: true,
  chat: true,
  grafanaUrl: true,
  ownerRef: true,
  counts: true,
  // Read from the catalog entry the page already loads, so Health draws its links while Karma loads.
  observability: true,
  // Spreads aren't recursive, so the owner's row and mark views come in directly too.
  owner: { ...TeamAvatarView, ...TeamRowView },
  ownerPerson: PersonRowView,
  onCall: OnCallView,
  system: CatalogEntityRowView,
  dependsOn: CatalogEntityListView,
  dependents: CatalogEntityListView,
  providesApis: CatalogEntityListView,
  providers: CatalogEntityListView,
  parts: CatalogEntityListView,
});

/** What breaks if it goes down, loaded once the page is showing. */
export const ImpactView = view<CatalogEntity>()({
  id: true,
  impact: true,
});

/** An API's endpoints and types. */
export const ApiReferenceView = view<CatalogEntity>()({
  id: true,
  apiReference: true,
});

/** A service on the Services home: what its row shows, with the team that owns it. */
export const ServiceItemView = view<CatalogEntityItem>()({
  id: true,
  kind: true,
  name: true,
  type: true,
  tags: true,
  description: true,
  href: true,
  owner: TeamNameView,
});

/**
 * The viewer's team on the Services home: what it owns, who's on call for it, and whether it has
 * teams under it, which decides where the page looks when it owns nothing.
 */
export const ServicesTeamView = view<Team>()({
  id: true,
  name: true,
  owns: true,
  ownsCount: true,
  onCall: OnCallListField,
  childCount: true,
});

/** The Services home: what the viewer opened recently and what their team owns. */
export const ServicesHomeView = view<Viewer>()({
  id: true,
  recentServices: { items: { node: ServiceItemView } },
  team: ServicesTeamView,
});

/** A team near the viewer's, with what it owns, for when theirs owns nothing. */
export const NearbyTeamView = view<TeamSummary>()({
  ...TeamNameView,
  id: true,
  name: true,
  owns: true,
  ownsCount: true,
});

const NearbyTeamListView = { items: { node: NearbyTeamView } };

/** The teams under a department, for one that owns everything through them. */
export const NearbyChildrenView = view<Team>()({
  id: true,
  children: NearbyTeamListView,
});

/** The teams beside a team, under the same parent. */
export const NearbySiblingsView = view<Team>()({
  id: true,
  siblings: NearbyTeamListView,
});

/** The request the Services home reads, shared by its loader, its page, and the prefetch on links. */
export const servicesHomeRequest = { viewer: { view: ServicesHomeView } } as const;

/**
 * Everything Services reads before a search, for its loader and the prefetch on links to it. A
 * team that owns nothing shows the teams nearest it instead (`nearbyServicesRequest`), which the
 * loader asks for once it knows.
 */
export const servicesHomePageRequests = definePageRequests(() => ({ home: servicesHomeRequest }));

/**
 * The teams nearest one that owns nothing: the teams under it when it has any, else those beside
 * it. Requested only then, since it reads each of those teams.
 */
export function nearbyServicesRequest(slug: string, under: boolean) {
  return under
    ? ({ team: { id: slug, view: NearbyChildrenView } } as const)
    : ({ team: { id: slug, view: NearbySiblingsView } } as const);
}

/** What's firing on it and where to watch it, loaded once the page is showing. */
export const ServiceHealthView = view<CatalogEntity>()({
  id: true,
  alerts: true,
  observability: true,
});

/** Unresolved errors in its Sentry project, loaded beside its alerts. */
export const ServiceSentryView = view<CatalogEntity>()({
  id: true,
  sentryIssues: true,
});

export function serviceSentryRequest(id: string) {
  return { catalogEntity: { id, view: ServiceSentryView } } as const;
}

/** The viewer's team and the unresolved errors in its services' Sentry projects. */
export const TeamSentryView = view<Team>()({
  id: true,
  name: true,
  sentryIssues: true,
});

/** The homepage's "Errors in your services". */
export const HomeSentryView = view<Viewer>()({
  id: true,
  team: TeamSentryView,
});

/** The request for a service's health section. */
export function serviceHealthRequest(id: string) {
  return { catalogEntity: { id, view: ServiceHealthView } } as const;
}

/** Incidents against its system's INCIDENT component, loaded once the page is showing. */
export const ServiceIncidentsView = view<CatalogEntity>()({
  id: true,
  incidents: ComponentIncidentsView,
});

/** The request for a service or system page's incidents section. */
export function serviceIncidentsRequest(id: string) {
  return { catalogEntity: { id, view: ServiceIncidentsView } } as const;
}

/** Its public GitHub repository, loaded once the page is showing. */
export const GitHubRepoView = view<CatalogEntity>()({
  id: true,
  githubRepo: true,
});

/** The request a service page reads. */
export function servicePageRequest(id: string) {
  return { catalogEntity: { id, view: ServicePageView } } as const;
}

/** The request for an API's reference, which its page shows below the rest. */
export function apiReferenceRequest(id: string) {
  return { catalogEntity: { id, view: ApiReferenceView } } as const;
}

/**
 * Everything a service page reads, for its loader and the prefetch on links to it. An API's
 * reference is the point of its page, so it's rendered with it. A component's deploys draw in
 * the browser only, but a link starts them since that section draws nothing until it knows.
 */
export const servicePageRequests = definePageRequests((ref: CatalogRef) => {
  const id = formatCatalogRef(ref);
  return {
    service: servicePageRequest(id),
    apiReference: ref.kind === "api" ? apiReferenceRequest(id) : null,
    deploys:
      ref.kind === "component" ? clientOnly(deployListRequest({ kind: "service", ref: id })) : null,
  };
});
