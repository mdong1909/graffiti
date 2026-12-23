import { rankMentionCandidates } from "@graffiti/shared/people/mentionCandidates.ts";
import type {
  MentionCandidate,
  MentionCandidateGroup,
} from "@graffiti/shared/people/mentionCandidates.ts";

/*
 * What search and the editor's pickers list when they open with nothing typed: the viewer's
 * circle, in an order that suits each, with a line saying why each row is there.
 */
import { CLOSENESS } from "./peopleCircle.ts";
import type { CirclePerson, CircleTeam, PeopleCircle } from "./peopleCircle.ts";
import { rankTypeahead } from "./rankTypeahead.ts";

/** One tile of search's People and teams row. */
export type CircleEntry =
  | { kind: "person"; person: CirclePerson }
  | { kind: "team"; team: CircleTeam };

/**
 * How many tiles search's row holds: two full rows of the header panel's three columns, so the
 * tools stay in view. On a phone, where the grid is one column, four.
 */
export const SEARCH_OPENING_LIMIT = 6;
export const SEARCH_OPENING_PHONE_LIMIT = 4;

/** How many rows `~` and `+` open on, and how `@` splits its rows between people and teams. */
const PEOPLE_LIMIT = 10;
const TEAMS_LIMIT = 8;
const REFERENCE_PEOPLE = 7;
const REFERENCE_TEAMS = 3;

/** How many people `~` and `@` list from the viewer's recent pages before their teammates. */
const RECENT_PEOPLE = 4;

/** Why someone is in the circle, as the line under their name says it. */
export function circlePersonReason(person: CirclePerson): string {
  switch (person.closeness) {
    case CLOSENESS.self:
      return "You";
    case CLOSENESS.manager:
      return "Your manager";
    case CLOSENESS.report:
      return "Reports to you";
    case CLOSENESS.team:
      return person.recent === null ? "On your team" : "On your team and opened recently";
    case CLOSENESS.peer:
      return "Shares your manager";
    default:
      return "Opened recently";
  }
}

/** Why a team is in the circle. */
export function circleTeamReason(team: CircleTeam): string {
  switch (team.closeness) {
    case CLOSENESS.team:
      return "Your team";
    case CLOSENESS.peer:
      return "Above your team";
    default:
      return "Opened recently";
  }
}

/**
 * Search opened empty: the viewer, their manager, their team, then the people and teams they
 * opened, newest first. Teammates and peers come only through recents, so the row follows
 * where the viewer goes rather than listing a whole team.
 */
export function searchOpening(circle: PeopleCircle, limit: number): Array<CircleEntry> {
  const ranked = rankTypeahead("", circle.people);
  const lead: Array<CircleEntry> = [
    ...ranked
      .filter((person) => person.closeness === CLOSENESS.self)
      .map((person): CircleEntry => ({ kind: "person", person })),
    ...ranked
      .filter((person) => person.closeness === CLOSENESS.manager)
      .map((person): CircleEntry => ({ kind: "person", person })),
    ...circle.teams
      .filter((team) => team.closeness === CLOSENESS.team)
      .map((team): CircleEntry => ({ kind: "team", team })),
  ];
  const recents = [
    ...circle.people
      .filter((person) => person.recent !== null && person.closeness > CLOSENESS.manager)
      .map((person) => ({ entry: { kind: "person", person } as const, recent: person.recent })),
    ...circle.teams
      .filter((team) => team.recent !== null && team.closeness !== CLOSENESS.team)
      .map((team) => ({ entry: { kind: "team", team } as const, recent: team.recent })),
  ]
    .sort((a, b) => (a.recent ?? 0) - (b.recent ?? 0))
    .map(({ entry }) => entry);
  return [...lead, ...recents].slice(0, limit);
}

/** What a person picker's groups are headed, as the approved mentions sketch draws them. */
export const MENTION_GROUPS = { recent: "Recent", team: "Your team" } as const;

/**
 * The circle as a mention picker's groups (`rankMentionCandidates`): people the viewer opened
 * recently, four at most, then their manager, reports, teammates and peers, closest first. The
 * viewer is left out: they rarely mention themself, and typing their name still finds them.
 */
export function circleMentionGroups(
  circle: PeopleCircle,
): Array<MentionCandidateGroup<CirclePerson>> {
  const recent = circle.people
    .filter((person) => person.recent !== null && person.closeness !== CLOSENESS.self)
    .sort((a, b) => (a.recent ?? 0) - (b.recent ?? 0))
    .slice(0, RECENT_PEOPLE);
  const team = rankTypeahead("", circle.people).filter(
    (person) => person.closeness !== CLOSENESS.self && person.closeness !== CLOSENESS.recent,
  );
  return [
    {
      label: MENTION_GROUPS.recent,
      people: recent.map((person) => ({ person, reason: "Opened recently" })),
    },
    {
      label: MENTION_GROUPS.team,
      people: team.map((person) => ({ person, reason: circlePersonReason(person) })),
    },
  ];
}

/** `~` opened empty: the circle's groups in order (`circleMentionGroups`). */
export function mentionOpeningPeople(
  circle: PeopleCircle,
  limit = PEOPLE_LIMIT,
): Array<MentionCandidate<CirclePerson>> {
  return rankMentionCandidates("", circleMentionGroups(circle), limit);
}

/** `+` opened empty: the viewer's team, the team above it, then teams they opened, newest first. */
export function mentionOpeningTeams(circle: PeopleCircle, limit = TEAMS_LIMIT): Array<CircleTeam> {
  return rankTypeahead("", circle.teams).slice(0, limit);
}

/** What `@` opens on, people above teams. */
export interface ReferenceOpening {
  people: Array<MentionCandidate<CirclePerson>>;
  teams: Array<CircleTeam>;
}

/** `@` opened empty: people as `~` lists them, then teams as `+` does. */
export function referenceOpening(circle: PeopleCircle): ReferenceOpening {
  return {
    people: mentionOpeningPeople(circle, REFERENCE_PEOPLE),
    teams: mentionOpeningTeams(circle, REFERENCE_TEAMS),
  };
}
