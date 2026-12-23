/*
 * The people and teams the viewer knows, kept in the browser so search and mentions can match
 * them as soon as someone types: the viewer, their manager, reports, team and peers, and the
 * people and teams they opened recently. Built from fate's cached `PeopleCircleView`.
 */

/** How close someone is to the viewer, closest first. Someone in several groups takes the closest. */
export const CLOSENESS = {
  self: 0,
  manager: 1,
  report: 2,
  team: 3,
  peer: 4,
  recent: 5,
} as const;

export type Closeness = (typeof CLOSENESS)[keyof typeof CLOSENESS];

/** Anything the typeahead can rank: a person by username, a team by slug. */
export interface TypeaheadCandidate {
  id: string;
  name: string;
  closeness: Closeness;
  /** Where they are among the viewer's recent pages, newest 0; null when not among them. */
  recent: number | null;
}

export interface CirclePerson extends TypeaheadCandidate {
  email: string;
  title: string | null;
  /** Their team's name, when the circle knows it (the viewer and their teammates). */
  team: string | null;
}

export interface CircleTeam extends TypeaheadCandidate {
  iconVersion: string | null;
  lead: { name: string; email: string | null } | null;
}

export interface PeopleCircle {
  people: Array<CirclePerson>;
  teams: Array<CircleTeam>;
}

export const EMPTY_CIRCLE: PeopleCircle = { people: [], teams: [] };

/** A person as the circle's view reads them. */
export interface CirclePersonData {
  id: string;
  name?: string | null;
  email?: string | null;
  title?: string | null;
}

/** A team as the circle's view reads it. */
export interface CircleTeamData {
  id: string;
  name?: string | null;
  iconVersion?: string | null;
  lead?: { person?: { name?: string | null; email?: string | null } | null } | null;
}

/** `PeopleCircleView`'s data, with its lists read out. */
export interface PeopleCircleData {
  person:
    | (CirclePersonData & {
        manager?: CirclePersonData | null;
        reports: ReadonlyArray<CirclePersonData>;
        peers: ReadonlyArray<CirclePersonData>;
      })
    | null;
  team:
    | (CircleTeamData & {
        members: ReadonlyArray<CirclePersonData>;
        parent?: CircleTeamData | null;
      })
    | null;
  recentPeople: ReadonlyArray<CirclePersonData>;
  recentTeams: ReadonlyArray<CircleTeamData>;
}

/** Keeps each id once, at its closest, and notes where it sits among the recents. */
class CandidateSet<T extends TypeaheadCandidate> {
  readonly byId = new Map<string, T>();

  add(candidate: T): void {
    const known = this.byId.get(candidate.id);
    if (!known) {
      this.byId.set(candidate.id, candidate);
      return;
    }
    const recent =
      known.recent === null
        ? candidate.recent
        : Math.min(known.recent, candidate.recent ?? known.recent);
    this.byId.set(
      candidate.id,
      candidate.closeness < known.closeness ? { ...candidate, recent } : { ...known, recent },
    );
  }

  list(): Array<T> {
    return [...this.byId.values()];
  }
}

/** The circle from its view's data. People without a name or email can't be shown, so they're left out. */
export function buildPeopleCircle(data: PeopleCircleData): PeopleCircle {
  const people = new CandidateSet<CirclePerson>();
  const teamName = data.team?.name ?? null;
  const addPerson = (
    person: CirclePersonData | null | undefined,
    closeness: Closeness,
    extra: { team?: string | null; recent?: number } = {},
  ) => {
    if (!person?.name || !person.email) {
      return;
    }
    people.add({
      id: person.id,
      name: person.name,
      email: person.email,
      title: person.title ?? null,
      team: extra.team ?? null,
      closeness,
      recent: extra.recent ?? null,
    });
  };

  const self = data.person;
  addPerson(self, CLOSENESS.self, { team: teamName });
  addPerson(self?.manager, CLOSENESS.manager);
  for (const report of self?.reports ?? []) {
    addPerson(report, CLOSENESS.report);
  }
  for (const member of data.team?.members ?? []) {
    addPerson(member, CLOSENESS.team, { team: teamName });
  }
  for (const peer of self?.peers ?? []) {
    addPerson(peer, CLOSENESS.peer);
  }
  data.recentPeople.forEach((person, index) =>
    addPerson(person, CLOSENESS.recent, { recent: index }),
  );

  const teams = new CandidateSet<CircleTeam>();
  const addTeam = (
    team: CircleTeamData | null | undefined,
    closeness: Closeness,
    recent?: number,
  ) => {
    if (!team?.name) {
      return;
    }
    const lead = team.lead?.person;
    teams.add({
      id: team.id,
      name: team.name,
      iconVersion: team.iconVersion ?? null,
      lead: lead?.name ? { name: lead.name, email: lead.email ?? null } : null,
      closeness,
      recent: recent ?? null,
    });
  };
  addTeam(data.team, CLOSENESS.team);
  addTeam(data.team?.parent, CLOSENESS.peer);
  data.recentTeams.forEach((team, index) => addTeam(team, CLOSENESS.recent, index));

  return { people: people.list(), teams: teams.list() };
}
