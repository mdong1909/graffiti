// @ts-nocheck -- it reads records, and there is no server to type them yet

import { view } from "react-fate";

import type { HomeFeed, Person, PersonSummary, Team, Viewer } from "../../records.ts";
import { feedRequest } from "../../tools/feed/views.ts";
import { IncidentBoardView } from "../../tools/jira/incidentViews.ts";
import { NewsFeedRowListView } from "../../tools/news/views.ts";
import { YourTeamSummaryView } from "../../tools/teams/views.ts";
import { JiraIssueTileListView } from "../../tools/tickets/views.ts";
import { DocEditRowListView, DocRowListView } from "../../tools/wiki/views.ts";
import { OnCallListField } from "../catalog/views.ts";
import {
  ActivityFeedView,
  PersonAvatarView,
  PersonListView,
  PersonRowView,
  TeamAvatarView,
  TeamLeadRowView,
  TeamRowListView,
} from "../identity/views.ts";
import { OutsideWaitingView } from "../notificationViews.ts";

/** Which of the viewer's accounts are connected, for the connect panel under the search box. */
export const HomeConnectionsView = view<Viewer>()({
  id: true,
  connections: true,
});

/**
 * Your team on the homepage: `YourTeamSummary`'s view (its row, who's in working hours, the team
 * above it), and everyone on it with their time zone.
 */
export const HomeTeamView = view<Team>()({
  ...TeamAvatarView,
  ...YourTeamSummaryView,
  id: true,
  name: true,
  lead: TeamLeadRowView,
  members: PersonListView,
});

/** What the viewer's team owns in Backstage, for Your services. */
export const HomeServicesView = view<Team>()({
  id: true,
  owns: true,
  ownsCount: true,
  onCall: OnCallListField,
  url: true,
});

/** The viewer themself on the homepage: their photo, title and team. */
export const HomeYouView = view<Person>()({
  ...PersonAvatarView,
  id: true,
  name: true,
  title: true,
  // With its mark, as You draws it.
  team: TeamAvatarView,
});

/** The viewer's direct reports, for Your reports. */
export const HomeReportsView = view<Person>()({
  id: true,
  reportCount: true,
  reports: PersonListView,
});

/** A direct report's org size, for their row in Your reports. */
export const ReportOrgView = view<PersonSummary>()({
  id: true,
  orgSize: true,
});

/**
 * The viewer's org for Your reports: its size, who joined it lately, and each direct report's
 * size. Read in the browser, since an org's walk can take a directory read per manager.
 */
export const HomeReportsOrgView = view<Viewer>()({
  id: true,
  person: {
    id: true,
    orgSize: true,
    orgJoined: true,
    reports: { items: { node: ReportOrgView } },
  },
});

/** What waits on the viewer in every tool, the Inbox's Your turn, for Waiting on you. */
export const HomeWaitingView = view<Viewer>()({
  id: true,
  inboxWaiting: true,
  outsideInbox: OutsideWaitingView,
});

/** What the preset picker needs: every starting list as admins set it, and the suggestion. */
export const HomePresetsView = view<Viewer>()({
  id: true,
  homeStartingLists: true,
  suggestedHomePreset: true,
});

/** Which panels the viewer's homepage shows, where, and whether they've edited it. */
export const HomeLayoutView = view<Viewer>()({
  id: true,
  homeLayout: true,
  seenHomePanels: true,
});

/*
 * Each panel asks for its own data, so nobody waits on a panel they don't have, and one that's
 * slow never holds up another. Two panels that show the same thing share a request.
 */

/** The viewer, for You. */
export const HomeViewerYouView = view<Viewer>()({
  id: true,
  username: true,
  person: HomeYouView,
});

/** The viewer's direct reports, for Your reports. */
export const HomeViewerReportsView = view<Viewer>()({
  id: true,
  username: true,
  person: HomeReportsView,
});

/** The viewer's team and who's on it, for Your team and Time zones. */
export const HomeViewerTeamView = view<Viewer>()({
  id: true,
  team: HomeTeamView,
});

/** What the viewer's team owns, for Your services, On call, and Your services' deploys. */
export const HomeViewerServicesView = view<Viewer>()({
  id: true,
  team: HomeServicesView,
});

/** What those panels ask for, and ask again when Backstage couldn't say. */
export const HOME_VIEWER_SERVICES_REQUEST = { viewer: { view: HomeViewerServicesView } } as const;

/** What the viewer opened lately, and who to look up first before they've opened anything, for Recent. */
export const HomeRecentView = view<Viewer>()({
  id: true,
  recentPages: true,
  recentPeople: PersonListView,
  recentStarters: PersonListView,
  recentTeams: TeamRowListView,
  recentDocs: DocRowListView,
  recentTickets: JiraIssueTileListView,
});

/** The viewer's active sprint, for Your sprint. */
export const HomeSprintView = view<Viewer>()({
  id: true,
  sprint: true,
});

/** Wiki pages the viewer watches, for Watched pages. */
export const HomeWatchedView = view<Viewer>()({
  id: true,
  watchedDocs: DocEditRowListView,
});

/** Someone new, with the day they started. */
export const NewPersonView = view<PersonSummary>()({
  ...PersonRowView,
  id: true,
  title: true,
  hireDate: true,
});

/** People who joined the viewer's People team lately, for New people. */
export const HomeNewPeopleView = view<Viewer>()({
  id: true,
  peopleTeam: true,
  newPeople: { items: { node: NewPersonView } },
});

/**
 * What the viewer did lately, for You's activity list: every feed source's lines about them
 * (`Viewer.activity`), and the services and accounts to prompt for.
 */
export const HomeYourActivityView = view<Viewer>()({
  id: true,
  activity: ActivityFeedView,
});

/**
 * What the viewer's team did lately, for Your team's activity list: every feed source's lines
 * about its members (`Viewer.teamActivity`). `username` leaves the viewer's own lines out.
 */
export const HomeTeamActivityView = view<Viewer>()({
  id: true,
  username: true,
  teamActivity: ActivityFeedView,
});

/** The latest from every News source, its lead first (`panelItems`), and a blog series it leads with, for News. */
export const HomeNewsView = view<HomeFeed>()({
  id: true,
  newsLatest: NewsFeedRowListView,
  newsSeries: true,
});

/** Cloudflare's ongoing and recently resolved incidents, for Incidents. */
export const HomeIncidentsView = view<Viewer>()({
  id: true,
  incidents: IncidentBoardView,
});

/** The viewer's homepage itself: which panels, where. The page can't be drawn without it. */
export const HOME_LAYOUT_REQUEST = { viewer: { view: HomeLayoutView } } as const;

/**
 * The homepage's own requests, which every visit makes whatever panels it shows, and which the
 * page waits for. Both come from Graffiti's own storage, so no outside service holds the page up.
 */
export const HOME_REQUESTS = [
  HOME_LAYOUT_REQUEST,
  { viewer: { view: HomeConnectionsView } },
] as const;

/**
 * Requests the homepage makes in the browser whatever panels it shows: the header ticker's (the
 * company-wide feed) and status pill's, which load once the page shows and which the shell keeps
 * warm with the panels' slow parts. The pill reads the Incidents panel's request, so the two
 * share one answer.
 */
export const HOME_CLIENT_REQUESTS = [feedRequest, { viewer: { view: HomeIncidentsView } }] as const;
