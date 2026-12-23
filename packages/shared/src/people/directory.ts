import type { TeamChannels } from "./backstage.ts";

/**
 * People and teams as every app names them. An app is given one `PeopleDirectory`: the company
 * directory when it's connected (`createConnectedDirectory` in `/server`, over People and
 * Backstage), a demo run's fictional company, or only the app's own signed-in people
 * (`appPeopleSource`, which finds people and nothing else). Nothing outside `/server` knows where
 * the directory's answers come from.
 */

/** A person in a list, a picker or a mention: what every source can say about them. */
export interface DirectoryPerson {
  /** Their email, as Access verifies it. */
  id: string;
  name: string;
  /** A photo URL, or null to draw their initials. */
  image: string | null;
  /** "Staff engineer, Workers", from the directory; null from an app's own sign-ins. */
  title: string | null;
  /** Workday's location as written ("Lisbon office", "Remote - Japan"); null when unknown. */
  location: string | null;
  /** Workday's time zone as written ("GMT-06:00 Central Time (Chicago)"); null when unknown. */
  timeZone: string | null;
}

/** One person read on their own, for their profile: what a list leaves out. */
export interface DirectoryProfile extends DirectoryPerson {
  pronouns: string | null;
  onLeave: boolean;
  /** Their first day, `YYYY-MM-DD`. */
  hireDate: string | null;
  /** Their cost center as Workday names it. */
  costCenter: string | null;
  /** How many people report to them directly. */
  reportCount: number;
}

/** A team named by another: its parent, a child, or one a person is on. */
export interface DirectoryTeamRef {
  /** Its handle (`+routing`), lowercase. */
  slug: string;
  name: string;
}

/** Where someone sits among the teams. */
export interface DirectoryPlacement {
  /** Every team they're on, their main team first. */
  teams: Array<DirectoryTeamRef>;
  /** They're on no team of their own, and `teams` is the one their manager leads. */
  viaManager: boolean;
  /** They sit above `teams` rather than in one: each is led by one of their direct reports. */
  aboveTeams: boolean;
}

/** Someone who leads a team: one of its contacts, or a member who manages other members. */
export interface DirectoryTeamLead {
  person: DirectoryPerson;
  /** Their contact roles on the team ("Head", "Engineering manager", …), if any. */
  roles: Array<string>;
  /** The team's members who report to them, by name. */
  reports: Array<DirectoryPerson>;
}

/** A team or department, read on its own for its page. */
export interface DirectoryTeam extends DirectoryTeamRef {
  /** "team", "department", … as the directory types it; null when it doesn't say. */
  kind: string | null;
  about: string | null;
  /** Its page in the directory's own catalog. */
  url: string | null;
  /** Where to change who's listed on it. */
  editUrl: string | null;
  jiraProjectKey: string | null;
  channels: TeamChannels;
  parent: DirectoryTeamRef | null;
  /** The teams under it, by name, each with its lead. */
  children: Array<DirectoryTeamRef & { lead: DirectoryTeamLead | null }>;
  /** Its contacts in the order the directory lists them, then members who manage others; each once. */
  leads: Array<DirectoryTeamLead>;
  /** Who leads it: the head contact, else its engineering manager, else its first contact. */
  lead: DirectoryTeamLead | null;
  /** Everyone on it by name, including people there through their manager, up to a few hundred. */
  members: Array<DirectoryPerson>;
  /** The members the directory doesn't list, there through their manager. */
  unlisted: Array<DirectoryPerson>;
  /** How many people are on it, counting any past those `members` lists. */
  memberCount: number;
}

/**
 * The company's people and teams, as one viewer may see them. Every read returns null or an
 * empty list for something the directory doesn't know.
 */
export interface PeopleDirectory {
  /** People whose name or email matches `query`, best first. */
  search: (query: string, options: { limit: number }) => Promise<ReadonlyArray<DirectoryPerson>>;
  /** People by ID, in the order asked, leaving out anyone the directory doesn't know. */
  people: (ids: ReadonlyArray<string>) => Promise<ReadonlyArray<DirectoryPerson>>;
  /**
   * Someone's profile: null when the directory answered and has no one by that ID, undefined when
   * it couldn't answer, so no one is told a colleague doesn't exist because of an outage.
   */
  profile: (id: string) => Promise<DirectoryProfile | null | undefined>;
  /** Everyone they report to, up to the top of the company, which comes first. */
  chain: (id: string) => Promise<ReadonlyArray<DirectoryPerson>>;
  /** Their direct reports, by name. */
  reports: (id: string) => Promise<ReadonlyArray<DirectoryPerson>>;
  /**
   * Everyone who reports to them at any depth, by ID, in no particular order: empty for someone
   * with no reports, and null when the directory couldn't say.
   */
  orgMembers: (id: string) => Promise<ReadonlyArray<string> | null>;
  /**
   * People who started on or after `since` (`YYYY-MM-DD`), newest first: everyone's, or only
   * those in `costCenter` (`DirectoryProfile.costCenter`). Leaves out anyone the directory hides
   * from its own pages.
   */
  recentHires: (
    since: string,
    options?: { costCenter?: string | undefined },
  ) => Promise<ReadonlyArray<DirectoryProfile>>;
  /**
   * Their photo, small (a list's avatar) to large (a profile's): null when they have none, or
   * undefined when the directory couldn't be read, so a caller can tell the two apart.
   */
  photo: (id: string, size: "sm" | "md" | "lg") => Promise<Response | null | undefined>;
  /** Teams whose name or handle matches `query`, best first. */
  searchTeams: (
    query: string,
    options: { limit: number },
  ) => Promise<ReadonlyArray<DirectoryTeamRef>>;
  /**
   * A team by its slug: null when the directory answered and has none, undefined when it couldn't
   * answer, so no one is told a team doesn't exist because of an outage.
   */
  team: (slug: string) => Promise<DirectoryTeam | null | undefined>;
  /**
   * The teams they're on: no teams when the directory answered and they're on none, and null only
   * when it couldn't answer, so a copy of someone's teams never empties on an outage.
   */
  placement: (id: string) => Promise<DirectoryPlacement | null>;
}
