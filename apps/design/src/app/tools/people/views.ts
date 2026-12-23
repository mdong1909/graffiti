// @ts-nocheck -- it reads records, and there is no server to type them yet

import { clientOnly, definePageRequests } from "@graffiti/shared/fate/pageRequests.ts";
import { view } from "react-fate";

import { NewPersonView } from "../../client/home/views.ts";
import {
  PersonAvatarView,
  PersonListView,
  PersonNameView,
  PersonRowView,
  TeamAvatarView,
  TeamRowView,
  ViewerWorkingHoursView,
  busyTimesRequest,
} from "../../client/identity/views.ts";
import type { AdminEdit, GraffitiEvent, Person, Team, TeamSummary, Viewer } from "../../records.ts";
import { wallRequest } from "../conversations/views.ts";
import { YourTeamSummaryView } from "../teams/views.ts";
import { wikiEditsRequest } from "../wiki/views.ts";
import { personOrTeamKey } from "./personOrTeam.ts";

/** What changes when someone uploads or removes their photo, refetched by those mutations. */
export const PhotoView = view<Person>()({
  id: true,
  hasPhoto: true,
  hasUploadedPhoto: true,
  photoVersion: true,
});

/** What changes when someone sets or clears their profile emoji, refetched by `viewer.setEmoji`. */
export const EmojiView = view<Person>()({
  id: true,
  emoji: true,
});

/** What changes when someone picks or resets their profile color, refetched by `viewer.setColor`. */
export const ColorView = view<Person>()({
  id: true,
  color: true,
});

/** When someone's tenure counts from, refetched by `person.setTenureStart`. */
export const TenureStartView = view<Person>()({
  id: true,
  hireDate: true,
  tenureStart: true,
});

/** What Edit profile changes on a profile, and how the viewer may edit it (`editAs`). */
export const ProfileEditView = view<Person>()({
  ...ColorView,
  id: true,
  name: true,
  email: true,
  hasPhoto: true,
  hasUploadedPhoto: true,
  photoVersion: true,
  emoji: true,
  color: true,
  editAs: true,
  hireDate: true,
  tenureStart: true,
});

/** One admin's edit of your profile, with who made it. */
export const AdminEditView = view<AdminEdit>()({
  id: true,
  field: true,
  at: true,
  admin: { ...PersonAvatarView, ...PersonNameView },
  adminName: true,
  emoji: true,
  emojiRemoved: true,
  previous: true,
  note: true,
});

/** The edits as a list field; read it with `useListView`. */
export const AdminEditListView = { items: { node: AdminEditView } };

/**
 * Admins' edits to your profile you can still change back, with your photo and emoji, which
 * changing one back restores.
 */
export const AdminEditsView = view<Viewer>()({
  id: true,
  adminEdits: AdminEditListView,
  person: { ...PhotoView, ...EmojiView },
});

/** A team on a profile, as its name with its mark or as a row: its kind and size too. */
export const ProfileTeamView = view<TeamSummary>()({
  ...TeamAvatarView,
  ...TeamRowView,
  id: true,
  name: true,
  kindLabel: true,
  memberCount: true,
});

/** All of someone's teams as a list field; read it with `useListView`. */
export const ProfileTeamListView = { items: { node: ProfileTeamView } };

/** What a profile page (`/~username`) shows first; its slower parts are requests of their own. */
export const ProfileView = view<Person>()({
  ...PersonAvatarView,
  // So the profile's own record can name them (a conversation's owner in Manage access).
  ...PersonNameView,
  ...PersonRowView,
  ...PhotoView,
  ...ProfileEditView,
  id: true,
  name: true,
  email: true,
  title: true,
  pronouns: true,
  emoji: true,
  color: true,
  isOnLeave: true,
  tenure: true,
  relationship: true,
  timeZone: true,
  workingHours: true,
  location: true,
  isSelf: true,
  hasPhoto: true,
  photoVersion: true,
  hasUploadedPhoto: true,
  editAs: true,
  hireDate: true,
  tenureStart: true,
  reportCount: true,
  github: true,
  discord: true,
  team: ProfileTeamView,
  teamViaManager: true,
  teamsInOrg: true,
  manager: PersonRowView,
  hasOpenedGraffiti: true,
  profileViews: true,
});

// The profile's slower parts, each a request of its own so the rest of the profile doesn't wait
// on them: every one looks up several people or teams.

/** Every team someone is on. */
export const ProfileTeamsView = view<Person>()({ id: true, teams: ProfileTeamListView });
/** Someone's direct reports. */
export const ProfileReportsView = view<Person>()({ id: true, reports: PersonListView });

/** What a profile page requests first. */
export function profileRequest(username: string) {
  return { person: { id: username, view: ProfileView } } as const;
}

export function profileTeamsRequest(username: string) {
  return { person: { id: username, view: ProfileTeamsView } } as const;
}

export function profileReportsRequest(username: string) {
  return { person: { id: username, view: ProfileReportsView } } as const;
}

/** Your own working hours, set beside theirs in a profile's Availability section. */
export function profileViewerRequest() {
  return { viewer: { view: ViewerWorkingHoursView } } as const;
}

/**
 * Everything a profile reads, for its loader and the prefetch on links to it. Its slower
 * sections (teams, reports, your hours) are their own requests, so the profile
 * itself doesn't wait on them. Busy times, wiki edits, activity, and the conversation draw in
 * the browser only, too slow to hold up the server render, but a link starts them so the profile
 * opens whole.
 */
export const profilePageRequests = definePageRequests((username: string) => {
  const owner = { kind: "person", username } as const;
  return {
    profile: profileRequest(username),
    teams: profileTeamsRequest(username),
    reports: profileReportsRequest(username),
    viewer: profileViewerRequest(),
    busyTimes: clientOnly(busyTimesRequest(username)),
    wikiEdits: clientOnly(wikiEditsRequest(owner)),
    activity: clientOnly(profileActivityRequest(username)),
    feed: clientOnly(profileFeedRequest(username)),
    conversation: clientOnly(wallRequest(personOrTeamKey(owner))),
  };
});

/** One person in the org chart: who they are and how many report to them. */
export const OrgCardView = view<Person>()({
  ...PersonAvatarView,
  ...PersonRowView,
  id: true,
  name: true,
  title: true,
  reportCount: true,
});

export const OrgCardListView = { items: { node: OrgCardView } };

/** The person the org chart centers on: who's above them and who reports to them. */
export const OrgFocusView = view<Person>()({
  ...OrgCardView,
  id: true,
  name: true,
  reportCount: true,
  manager: { id: true },
  chain: OrgCardListView,
  reports: OrgCardListView,
});

/** Their manager, for the peers they sit among. */
export const OrgPeersView = view<Person>()({
  id: true,
  reports: OrgCardListView,
});

/**
 * Everything the org chart reads, for its loader and the prefetch on links to it. Their
 * manager's reports, the peers they sit among, load once the chart knows who the manager is.
 */
export const orgChartPageRequests = definePageRequests((username: string) => ({
  focus: { person: { id: username, view: OrgFocusView } },
}));

/**
 * What the People page (`/people`) shows before a search: the viewer and their manager, their
 * team, their reports, who's new in their org, and who they viewed recently.
 */
export const HomePersonView = view<Person>()({
  ...PersonRowView,
  id: true,
  manager: PersonRowView,
  reports: PersonListView,
});

export const HomeTeamView = view<Team>()({
  ...YourTeamSummaryView,
  id: true,
  name: true,
  members: PersonListView,
});

/** Someone who joined the viewer's org, with their first day. */
export const NewInOrgView = { items: { node: NewPersonView } };

export const PeopleHomeView = view<Viewer>()({
  id: true,
  person: HomePersonView,
  team: HomeTeamView,
  /** Their org in People, which `newPeople` is drawn from, for its heading. */
  peopleTeam: true,
  newPeople: NewInOrgView,
  recentPeople: PersonListView,
});

/** The request People's home reads, shared by its loader, its page, and the prefetch on links. */
export function peopleHomeRequest() {
  return { viewer: { view: PeopleHomeView } } as const;
}

/** Everything People reads, for its loader and the prefetch on links to it. */
export const peoplePageRequests = definePageRequests(() => ({ home: peopleHomeRequest() }));

/** Whose profile the feed under the activity graph is on, for the viewer's own switch. */
export const ProfileFeedView = view<Person>()({
  id: true,
  isSelf: true,
});

/** One of the viewer's own events in Graffiti, as a line of their history. */
export const HistoryEventView = view<GraffitiEvent>()({
  id: true,
  tool: true,
  at: true,
  actor: { ...PersonAvatarView, ...PersonNameView },
  actorName: true,
  sentence: true,
  own: true,
  target: true,
  href: true,
  visibility: true,
});

/** The viewer's events as a list field; read it with `useListView`. */
export const HistoryEventListView = { items: { node: HistoryEventView } };

/** Everything the viewer did in Graffiti, private changes included, behind their own switch. */
export const OwnHistoryView = view<Viewer>()({ id: true, history: HistoryEventListView });

/** Someone's activity on their profile: the accounts they connected and what they did each day. */
export const ProfileActivityView = view<Person>()({
  id: true,
  isSelf: true,
  github: true,
  canConnectGitHub: true,
  activity: true,
});

/** The Activity section on someone's profile (`ProfileActivity`). */
export function profileActivityRequest(username: string) {
  return { person: { id: username, view: ProfileActivityView } } as const;
}

/** What someone did in the last two weeks, under their activity graph (`ProfileFeed`). */
export function profileFeedRequest(username: string) {
  return { person: { id: username, view: ProfileFeedView } } as const;
}
