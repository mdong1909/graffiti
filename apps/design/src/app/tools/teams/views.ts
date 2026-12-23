// @ts-nocheck -- it reads records, and there is no server to type them yet

import { clientOnly, definePageRequests } from "@graffiti/shared/fate/pageRequests.ts";
import { view } from "react-fate";

import { OnCallView } from "../../client/catalog/views.ts";
import {
  PersonAvatarView,
  PersonListView,
  PersonNameView,
  PersonRowView,
  TeamAvatarView,
  TeamLeadRowView,
  TeamRowListView,
  TeamRowView,
} from "../../client/identity/views.ts";
import type { PersonSummary, Team, TeamLead, Viewer } from "../../records.ts";
import { deployListRequest } from "../changes/views.ts";

/** What changes when someone on the team uploads or removes its icon. */
export const IconView = view<Team>()({
  id: true,
  iconVersion: true,
});

/** What changes when someone on the team picks its color. */
export const TeamColorView = view<Team>()({
  id: true,
  color: true,
});

/** A lead on their team's page: their row in the side column, and who heads their group of members. */
export const TeamPageLeadView = view<TeamLead>()({
  ...TeamLeadRowView,
  id: true,
  reportCount: true,
  person: PersonRowView,
  reports: { items: { node: view<PersonSummary>()({ id: true }) } },
});

/** A team's leads on its page, as a list field; read it with `useListView`. */
export const TeamPageLeadListView = { items: { node: TeamPageLeadView } };

/** Who leads a team, by name in its page's heading. */
export const TeamHeadingLeadView = view<TeamLead>()({
  id: true,
  person: PersonNameView,
});

/** Everything a team page (`/+slug`) shows. */
export const TeamPageView = view<Team>()({
  ...TeamAvatarView,
  ...IconView,
  id: true,
  name: true,
  kindLabel: true,
  about: true,
  url: true,
  jiraProjectKey: true,
  frontDoorUrl: true,
  escalationsChatUrl: true,
  hasPagerDuty: true,
  memberCount: true,
  unlisted: true,
  owns: true,
  ownsCount: true,
  relationship: true,
  place: true,
  editAs: true,
  color: true,
  // Spreads aren't recursive, so the heading's mark for it comes in directly too.
  parent: { ...TeamAvatarView, ...TeamRowView },
  children: TeamRowListView,
  lead: TeamHeadingLeadView,
  leads: TeamPageLeadListView,
  members: PersonListView,
});

/**
 * The viewer's team as `YourTeamSummary` draws it on the homepage and People's and Teams' homes:
 * its row, who's in working hours, and the team above it.
 */
export const YourTeamSummaryView = view<Team>()({
  ...TeamRowView,
  id: true,
  name: true,
  memberCount: true,
  members: PersonListView,
  parent: TeamRowView,
});

/**
 * The viewer's team on the Teams page (`/teams`): its card, then the teams beside it and inside
 * it.
 */
export const HomeTeamView = view<Team>()({
  ...TeamRowView,
  ...YourTeamSummaryView,
  id: true,
  name: true,
  parent: TeamRowView,
  siblings: TeamRowListView,
  children: TeamRowListView,
});

/** What the Teams page shows before a search: the viewer's team and the teams they viewed recently. */
export const TeamsHomeView = view<Viewer>()({
  id: true,
  team: HomeTeamView,
  recentTeams: TeamRowListView,
});

/** The request the Teams page reads. */
export function teamsHomeRequest() {
  return { viewer: { view: TeamsHomeView } } as const;
}

/** Everything Teams reads, for its loader and the prefetch on links to it. */
export const teamsPageRequests = definePageRequests(() => ({ home: teamsHomeRequest() }));

/** The request a team page reads. */
export function teamPageRequest(slug: string) {
  return { team: { id: slug, view: TeamPageView } } as const;
}

/**
 * Everything a team page reads, for its loader and the prefetch on links to it. Its deploys
 * draw in the browser only, but a link starts them since that section draws nothing until it
 * knows.
 */
export const teamPageRequests = definePageRequests((slug: string) => ({
  team: teamPageRequest(slug),
  deploys: clientOnly(deployListRequest({ kind: "team", slug })),
}));

/** Who's on call for the team's own PagerDuty service, loaded once its page is showing. */
export const TeamOnCallView = view<Team>()({
  id: true,
  teamOnCall: OnCallView,
});

/** The request for a team page's On call section. */
export function teamOnCallRequest(slug: string) {
  return { team: { id: slug, view: TeamOnCallView } } as const;
}

/** A member while planning a time with the team: their face, first name, zone, and hours. */
export const TeamPlanMemberView = view<PersonSummary>()({
  ...PersonAvatarView,
  id: true,
  name: true,
  email: true,
  timeZone: true,
  isOnLeave: true,
  workingHours: true,
});

/** The team's members as a list field, for planning; read it with `useListView`. */
export const TeamPlanMemberListView = { items: { node: TeamPlanMemberView } };

/** Everyone on the team, for planning a time with them. */
export const TeamPlanView = view<Team>()({
  id: true,
  name: true,
  members: TeamPlanMemberListView,
});

/** You, while planning a time with a team: your face, first name, and hours. */
export const TeamPlanViewerView = view<Viewer>()({
  id: true,
  person: TeamPlanMemberView,
});

/** A member's busy times, read once planning starts, since each takes seconds on a miss. */
export const TeamMemberBusyView = view<PersonSummary>()({
  id: true,
  availability: true,
});

/** Your own busy times, beside the team's. */
export const ViewerBusyView = view<Viewer>()({
  id: true,
  person: TeamMemberBusyView,
});

/** Everyone's busy times on the team, as a list field. */
export const TeamMemberBusyListView = { items: { node: TeamMemberBusyView } };

/** Everyone's busy times on the team. */
export const TeamBusyView = view<Team>()({
  id: true,
  members: TeamMemberBusyListView,
});

/** What planning a time with the team reads first: the members and your own hours. */
export function teamPlanRequest(slug: string) {
  return {
    team: { id: slug, view: TeamPlanView },
    viewer: { view: TeamPlanViewerView },
  } as const;
}

/** Then everyone's calendars, yours included. */
export function teamBusyRequest(slug: string) {
  return {
    team: { id: slug, view: TeamBusyView },
    viewer: { view: ViewerBusyView },
  } as const;
}
