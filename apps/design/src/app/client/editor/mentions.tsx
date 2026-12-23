import type {
  IslandPicker,
  PickerItem,
  PickerResults,
} from "@graffiti/client/markdown/islandPicker.ts";
import { rankMentionCandidates } from "@graffiti/shared/people/mentionCandidates.ts";
import type { MentionCandidate } from "@graffiti/shared/people/mentionCandidates.ts";
import { LinkSimpleIcon } from "@phosphor-icons/react";

import type { SearchResult } from "../../shared/search.ts";
import { helpHref } from "../../tools/help/topics.ts";
import { getRemoteSearchSource } from "../../tools/registry.ts";
import type { RemoteSearchSource } from "../../tools/registry.ts";
import { openHelp } from "../help/helpStore.ts";
import { mixResults } from "../search/mixed.ts";
import { resultIcon } from "../search/resultIcon.tsx";
import {
  circleMentionGroups,
  circlePersonReason,
  circleTeamReason,
  MENTION_GROUPS,
  mentionOpeningPeople,
  mentionOpeningTeams,
  referenceOpening,
} from "../typeahead/circleOpening.ts";
import { getPeopleCircle } from "../typeahead/circleStore.ts";
import type { CirclePerson, CircleTeam } from "../typeahead/peopleCircle.ts";
import { peopleTypeahead } from "../typeahead/peopleTypeahead.ts";
import { circlePersonResult, circleTeamResult } from "../typeahead/typeaheadResults.ts";
import type { TypeaheadGroup } from "../typeahead/typeaheadResults.ts";
import { REFERENCE_KIND_ICONS } from "./referenceKindIcons.ts";
import {
  KEY_TRIGGER,
  keyReferences,
  PERSON_TRIGGER,
  recognizedReferences,
  resultReference,
  TEAM_TRIGGER,
  withoutRepeats,
} from "./references.ts";
import type { ReferenceChoice } from "./references.ts";

/** How many rows the picker offers at once. */
const LIMIT = 10;

function sources(ids: ReadonlyArray<string>): ReadonlyArray<RemoteSearchSource> {
  return ids.flatMap((id) => getRemoteSearchSource(id) ?? []);
}

/**
 * The search sources `@` reaches, each the same source the search box asks. Add one here when
 * its results can be referenced (they become an island, or a link to their page).
 */
const SOURCES = sources(["people", "teams", "wiki", "services"]);
const PEOPLE = sources(["people"]);
const TEAMS = sources(["teams"]);

function pickerItem(choice: ReferenceChoice, icon: PickerItem["icon"], group?: string): PickerItem {
  return {
    group,
    key: choice.key,
    label: choice.label,
    subtitle: choice.subtitle,
    icon,
    attrs: choice.attrs,
    island: choice.island,
    // A kind with no island is a link to where it goes.
    link: choice.island ? undefined : choice.href,
  };
}

/** Rows for what a query names on its own, before any search. */
function recognizedItems(choices: ReadonlyArray<ReferenceChoice>): Array<PickerItem> {
  return choices.map((choice) =>
    pickerItem(
      choice,
      resultIcon({
        icon: REFERENCE_KIND_ICONS.get(choice.kind) ?? LinkSimpleIcon,
        title: choice.label,
      }),
    ),
  );
}

/** How long typing pauses before a picker asks the server; what the browser knows shows at once. */
const SERVER_DEBOUNCE_MS = 150;

/**
 * A gate for one picker's server requests: each call resolves once typing pauses, false when a
 * newer query came in meanwhile, so only the last query of a burst reaches the server.
 */
function typingPause(): () => Promise<boolean> {
  let latest = 0;
  return () => {
    const mine = ++latest;
    return new Promise((resolve) => {
      setTimeout(() => resolve(mine === latest), SERVER_DEBOUNCE_MS);
    });
  };
}

/**
 * The heading a source's rows sit under: people the viewer doesn't work with come from the
 * directory, and every other kind under its tool's name.
 */
function sourceGroup(source: RemoteSearchSource): string {
  return source.id === "people" ? "Directory" : source.label();
}

/** A search result as a picker row, or null for one that can't be referenced. */
function resultItem(
  source: RemoteSearchSource,
  result: SearchResult,
  group: string = sourceGroup(source),
): PickerItem | null {
  const choice = resultReference(source, result);
  return choice
    ? pickerItem(
        choice,
        resultIcon({ icon: source.icon, entity: result.entity, title: result.title }),
        group,
      )
    : null;
}

/**
 * Rows in the order given, each group's rows moved up beside the first of its group, so a heading
 * is drawn once.
 */
function grouped(rows: ReadonlyArray<PickerItem>): Array<PickerItem> {
  const groups = new Map<string | undefined, Array<PickerItem>>();
  for (const row of rows) {
    groups.set(row.group, [...(groups.get(row.group) ?? []), row]);
  }
  return [...groups.values()].flat();
}

/** People from the viewer's circle as picker rows, under their group, saying why they're there. */
function candidateItems(
  candidates: ReadonlyArray<MentionCandidate<CirclePerson>>,
): Array<PickerItem> {
  const [personSource] = PEOPLE;
  if (!personSource) {
    return [];
  }
  return candidates.flatMap(({ person, group }) => {
    const result = circlePersonResult(person);
    const subtitle = [circlePersonReason(person), person.title].filter((fact): fact is string =>
      Boolean(fact),
    );
    return result ? (resultItem(personSource, { ...result, subtitle }, group) ?? []) : [];
  });
}

/** Rows from the viewer's circle, closest first, as the typeahead ranked them. */
function circleItems(groups: ReadonlyArray<TypeaheadGroup>): Array<PickerItem> {
  return groups.flatMap(({ source, response }) =>
    response.status === "ok"
      ? response.results.flatMap(
          (result) =>
            resultItem(
              source,
              result,
              source.id === "people" ? MENTION_GROUPS.team : sourceGroup(source),
            ) ?? [],
        )
      : [],
  );
}

/** Rows from search sources, ranked exactly as the search box ranks them. */
function searchItems(query: string, groups: ReadonlyArray<TypeaheadGroup>): Array<PickerItem> {
  return mixResults(query, [], [...groups]).rows.flatMap((row) =>
    row.kind === "result" ? (resultItem(row.source, row.result) ?? []) : [],
  );
}

/**
 * A picker's rows: people and teams the viewer knows at once (`peopleTypeahead`), then the
 * search sources' results added below them as they land. `recognized` rows (a key or link the
 * query names) go first, or last when `recognizedLast`, for a handle search may not find.
 */
function typeaheadItems(
  query: string,
  from: ReadonlyArray<RemoteSearchSource>,
  wait: () => Promise<boolean>,
  recognized: ReadonlyArray<PickerItem>,
  { recognizedLast = false } = {},
): PickerResults {
  const { local, remote } = peopleTypeahead(query, from, wait);
  // The people the viewer works with, ranked as every app's mention picker ranks them.
  const near = from.some((source) => source.id === "people")
    ? candidateItems(rankMentionCandidates(query, circleMentionGroups(getPeopleCircle()), LIMIT))
    : [];
  const rows = (found: ReadonlyArray<PickerItem>) =>
    grouped(
      withoutRepeats(
        recognizedLast ? [...near, ...found, ...recognized] : [...recognized, ...near, ...found],
      ),
    ).slice(0, LIMIT);
  return {
    items: recognizedLast
      ? grouped(withoutRepeats([...near, ...circleItems(local)])).slice(0, LIMIT)
      : rows(circleItems(local)),
    more: remote.then((groups) => rows(searchItems(query, groups))),
  };
}

/**
 * Rows for a picker opened with nothing typed: the viewer's circle, each saying why it's there
 * where search results would give a title and team.
 */
function openingItems(
  people: ReadonlyArray<MentionCandidate<CirclePerson>>,
  teams: ReadonlyArray<CircleTeam>,
): Array<PickerItem> {
  const [teamSource] = TEAMS;
  // A source missing from the registry offers nothing, as `sources` leaves it out.
  return [
    ...candidateItems(people),
    ...(teamSource
      ? teams.flatMap(
          (team) =>
            resultItem(teamSource, {
              ...circleTeamResult(team),
              subtitle: circleTeamReason(team),
            }) ?? [],
        )
      : []),
  ];
}

/** Whether a picker has something to list for `query`: anything typed, or a circle to open on. */
function hasOpening(query: string, opening: () => ReadonlyArray<unknown>): boolean {
  return query !== "" || opening().length > 0;
}

const openingPeople = () => mentionOpeningPeople(getPeopleCircle());
const openingTeams = () => mentionOpeningTeams(getPeopleCircle());
const openingReferences = () => {
  const { people, teams } = referenceOpening(getPeopleCircle());
  return openingItems(people, teams);
};

/**
 * `@` in Graffiti's editor references anything: a person, a team, a wiki page, a service, a pull
 * request or a Jira issue. A key or link it recognizes comes first (`recognizedReferences`),
 * then the people and teams the viewer knows, at once, then results from the search box's own
 * sources, asked and ranked exactly as the search box does (`peopleTypeahead`, `mixResults`).
 * A pick inserts the directive the server writes for the same thing, or a link for kinds that
 * have none. Opened with nothing typed, it lists the people and teams closest to the viewer.
 */
const referencePause = typingPause();
export const REFERENCE_PICKER: IslandPicker = {
  char: "@",
  label: "References",
  island: "person",
  prompt: "Type a name or a key, or paste a link",
  empty: "Nothing matches",
  help: {
    label: "How references work",
    href: helpHref("references"),
    open: () => openHelp("references"),
  },
  minQueryLength: 0,
  ready: (query) => hasOpening(query, openingReferences),
  search: (query) =>
    query === ""
      ? openingReferences()
      : typeaheadItems(
          query,
          SOURCES,
          referencePause,
          recognizedItems(recognizedReferences(query, window.location.origin)),
        ),
};

/**
 * `~` and a name lists people, as the server links `~username` in prose. The handle as typed
 * comes last, for someone search doesn't find by it. `~` alone lists the people closest to the
 * viewer.
 */
const personPause = typingPause();
export const PERSON_PICKER: IslandPicker = {
  pattern: PERSON_TRIGGER,
  label: "People",
  island: "person",
  prompt: "Type a name",
  empty: "No one matches",
  minQueryLength: 0,
  ready: (query) => hasOpening(query, openingPeople),
  search: (query) =>
    query === ""
      ? openingItems(openingPeople(), [])
      : typeaheadItems(
          query,
          PEOPLE,
          personPause,
          recognizedItems(recognizedReferences(`~${query}`, window.location.origin)),
          { recognizedLast: true },
        ),
};

/**
 * `+` and a name lists teams, as the server links `+team` in prose. `+` alone lists the viewer's
 * team, the team above it, and teams they opened recently.
 */
const teamPause = typingPause();
export const TEAM_PICKER: IslandPicker = {
  pattern: TEAM_TRIGGER,
  label: "Teams",
  island: "team",
  prompt: "Type a team",
  empty: "No team matches",
  minQueryLength: 0,
  ready: (query) => hasOpening(query, openingTeams),
  search: (query) =>
    query === ""
      ? openingItems([], openingTeams())
      : typeaheadItems(
          query,
          TEAMS,
          teamPause,
          recognizedItems(recognizedReferences(`+${query}`, window.location.origin)),
          { recognizedLast: true },
        ),
};

/**
 * The start of a key (`RM-`, `owner/repo#`, `group/project!`) offers what it names once its
 * number is typed (`keyReferences`). Jira, GitHub and GitLab have no search source yet, so
 * there's nothing to list before then.
 */
export const KEY_PICKER: IslandPicker = {
  pattern: KEY_TRIGGER,
  label: "Issues and pull requests",
  island: "github",
  prompt: "Type the number",
  empty: "Nothing matches",
  ready: (query) => /\d$/.test(query),
  search: (query) => recognizedItems(keyReferences(query)),
};

/** Every picker that inserts a reference, for an editor's `pickers`. */
export const REFERENCE_PICKERS: ReadonlyArray<IslandPicker> = [
  REFERENCE_PICKER,
  PERSON_PICKER,
  TEAM_PICKER,
  KEY_PICKER,
];
