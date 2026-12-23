// @ts-nocheck -- it reads records, and there is no server to type them yet

import { view } from "react-fate";

import type {
  ActivityFeed,
  FeedLine,
  FeedLines,
  Person,
  PersonSummary,
  Team,
  TeamLead,
  TeamSummary,
  Viewer,
} from "../../records.ts";

/**
 * The fate views behind the shared person and team components. A page selects them where it
 * shows someone (`manager: PersonRowView`) and passes the refs down; each component reads its
 * own view, so adding a field to a row is a change here, not in every page's loader.
 */

export const PersonAvatarView = view<PersonSummary>()({
  id: true,
  name: true,
  email: true,
  hasPhoto: true,
  photoVersion: true,
  emoji: true,
  color: true,
});

/** What `PersonName` reads: their name, and what its avatar draws from. */
export const PersonNameView = view<PersonSummary>()({
  id: true,
  name: true,
  email: true,
  hasPhoto: true,
  photoVersion: true,
  color: true,
});

export const PersonRowView = view<PersonSummary>()({
  ...PersonAvatarView,
  ...PersonNameView,
  id: true,
  name: true,
  title: true,
  timeZone: true,
  location: true,
  isOnLeave: true,
});

/**
 * What `PersonMention` asks fate for. A page whose server render shows someone's mention
 * prefetches this, or the render fails for data its loader didn't fetch.
 */
export function personMentionRequest(username: string) {
  return { person: { id: username, view: PersonRowView } } as const;
}

export const TeamAvatarView = view<TeamSummary>()({
  id: true,
  name: true,
  iconVersion: true,
  color: true,
});

export const TeamNameView = view<TeamSummary>()({
  id: true,
  name: true,
});

/**
 * Their team, for `PersonName`'s `team`, selected beside the name's view where it's passed. Its
 * own view, since a person's team is a Backstage lookup that a name alone doesn't need.
 */
export const PersonTeamView = view<Person>()({
  id: true,
  team: TeamAvatarView,
});

export const PersonCardView = view<Person>()({
  ...PersonAvatarView,
  id: true,
  name: true,
  title: true,
  pronouns: true,
  emoji: true,
  isOnLeave: true,
  relationship: true,
  timeZone: true,
  location: true,
  // With its mark, as the card draws it.
  team: TeamAvatarView,
});

export const TeamLeadRowView = view<TeamLead>()({
  id: true,
  roles: true,
  reportCount: true,
  person: PersonRowView,
});

/** People as a list field (`reports`, `members`); read it with `useListView`. */
export const PersonListView = { items: { node: PersonRowView } };

/** A team's leads as a list field; read it with `useListView`. */
export const TeamLeadListView = { items: { node: TeamLeadRowView } };

export const TeamCardView = view<Team>()({
  ...TeamAvatarView,
  id: true,
  name: true,
  kindLabel: true,
  about: true,
  memberCount: true,
  childCount: true,
  relationship: true,
  place: true,
  // With its mark, as the card draws it.
  parent: TeamAvatarView,
  lead: TeamLeadRowView,
  // Everyone who leads it, which only the team page's preview draws (`TeamPreview`).
  leads: TeamLeadListView,
});

/** A team as `TeamRow` draws it wherever teams are listed: its mark, name, and lead. */
export const TeamRowView = view<TeamSummary>()({
  // Spreads aren't recursive, so the mark's view comes in directly too, for `TeamMark`.
  ...TeamAvatarView,
  ...TeamNameView,
  id: true,
  name: true,
  lead: TeamLeadRowView,
});

/** Teams as a list field, each with its lead; read it with `useListView`. */
export const TeamRowListView = { items: { node: TeamRowView } };

/** Whether someone's busy now, by their calendar; requested on its own since it takes seconds. */
export const PersonAvailabilityView = view<Person>()({
  id: true,
  availability: true,
  isOnLeave: true,
});

/** The direct message you have with someone, for Message; requested on its own, as it's slow. */
export const PersonChatDmView = view<Person>()({
  id: true,
  chatDm: true,
});

/**
 * Someone's working hours, theirs or the assumed 9 to 5, and what `viewer.setWorkingHours`
 * refetches.
 */
export const PersonWorkingHoursView = view<Person>()({
  id: true,
  workingHours: true,
});

/** Your own working hours and name, to set beside someone else's on their profile. */
export const ViewerWorkingHoursView = view<Viewer>()({
  id: true,
  person: { ...PersonWorkingHoursView, name: true },
});

/** Your own calendar, to set beside someone else's on their profile. */
export const ViewerAvailabilityView = view<Viewer>()({
  id: true,
  person: PersonAvailabilityView,
});

/** Your busy times and someone's, in one request, to compare on their profile (`useBusyTimes`). */
export function busyTimesRequest(username: string) {
  return {
    person: { id: username, view: PersonAvailabilityView },
    viewer: { view: ViewerAvailabilityView },
  } as const;
}

/** One line of a feed, as `ActivityLine` draws it (`useFeedLines` makes it an `ActivityEvent`). */
export const FeedLineView = view<FeedLine>()({
  id: true,
  key: true,
  source: true,
  personName: true,
  // Their photo leads the line, and their name opens their card.
  person: { ...PersonAvatarView, ...PersonNameView },
  sentence: true,
  own: true,
  target: true,
  href: true,
  at: true,
  dayOnly: true,
  bySource: true,
});

/**
 * One feed source's lines (`defineFeedLoaders`), for a feed or an Activity section. Read its
 * lines with `useFeedLines`, which reads every source's in one go.
 */
export const FeedLinesView = view<FeedLines>()({
  id: true,
  source: true,
  readable: true,
  lines: { items: { node: FeedLineView } },
});

/** What someone or a team did lately, for the Activity section of their page. */
export const ActivityFeedView = view<ActivityFeed>()({
  id: true,
  sources: { items: { node: FeedLinesView } },
});

/** Just your color, for your own avatar (`OwnAvatar`); the rest comes with the session. */
export const OwnProfileView = view<Person>()({
  id: true,
  color: true,
});
