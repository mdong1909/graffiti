import { DEFAULT_THEME } from "@mantine/core";
import { clientRoot, createClient, getSelectionPlan } from "@nkzw/fate";
import type { FateRecord, Transport } from "@nkzw/fate";
import { view } from "react-fate";

import { PREVIEW_PEOPLE } from "../app/client/home/preview/previewPeople.ts";
import type { PreviewPersonKey } from "../app/client/home/preview/previewPeople.ts";
import type { PersonRef } from "../app/client/identity/person.ts";
import {
  PersonCardView,
  PersonChatDmView,
  PersonNameView,
  PersonRowView,
  PersonTeamView,
  TeamRowView,
} from "../app/client/identity/views.ts";
import type { Person } from "../app/records.ts";
import type { ProfileEditor } from "../app/shared/profile-edit.ts";
import { ProfileEditView } from "../app/tools/people/views.ts";

/**
 * A fate client of its own for Graffiti UI, holding the fictional people from the homepage
 * panels' previews and a team they're on, so components that read fate records draw here
 * without the live graph. It never reaches the server: anything it doesn't hold stays loading.
 */

const TITLES: Record<PreviewPersonKey, string> = {
  sitamet: "Systems Engineer",
  thealexample: "Engineering Manager",
  caseycorp: "Product Manager",
  "sample-blue": "Senior Systems Engineer",
  nmcfake: "Product Designer",
  patplaceholder: "Director, Engineering",
  leelorem: "VP, Engineering",
  "i-p-s-a": "Support Engineer",
};

const PEOPLE: ReadonlyArray<PreviewPersonKey> = [
  "sitamet",
  "thealexample",
  "caseycorp",
  "sample-blue",
  "nmcfake",
  "patplaceholder",
  "leelorem",
  "i-p-s-a",
];

const ZONE = {
  name: "Western European Time",
  offset: "GMT+00:00",
  offsetMinutes: 0,
  iana: "Europe/Lisbon",
};

const TEAM_ID = "example-edge";
const TEAM_NAME = "Edge Example";
const TEAM_COLOR = "#0e9f6e";

/** How the viewer may edit each one's profile, so Profile actions shows each case. */
const EDIT_AS: Partial<Record<PreviewPersonKey, ProfileEditor>> = {
  nmcfake: "self",
  "i-p-s-a": "admin",
};

/** A fictional person's id: their username, marked as an example so it's never someone real. */
const personId = (key: PreviewPersonKey) => `${key}-example`;

function personRecord(key: PreviewPersonKey): FateRecord {
  return {
    __typename: "Person",
    id: personId(key),
    name: PREVIEW_PEOPLE[key].name,
    email: `${key}@example.com`,
    hasPhoto: false,
    hasUploadedPhoto: false,
    photoVersion: null,
    emoji: null,
    // The preview's color as the hex a profile stores.
    color: DEFAULT_THEME.colors[PREVIEW_PEOPLE[key].color][6],
    title: TITLES[key],
    timeZone: ZONE,
    location: "Remote - Portugal",
    pronouns: null,
    isOnLeave: false,
    relationship: null,
    team: {
      __typename: "Team",
      id: TEAM_ID,
      name: TEAM_NAME,
      iconVersion: null,
      color: TEAM_COLOR,
    },
    editAs: EDIT_AS[key] ?? null,
    hireDate: null,
    tenureStart: null,
    // A made-up direct message, so Message shows as it does when there is one.
    chatDm: { status: "ok", data: "spaces/AAAAexample" },
  };
}

function teamRecord(): FateRecord {
  return {
    __typename: "Team",
    id: TEAM_ID,
    name: TEAM_NAME,
    iconVersion: null,
    color: TEAM_COLOR,
    lead: {
      __typename: "TeamLead",
      id: `${TEAM_ID}:${personId("thealexample")}`,
      roles: ["Manager"],
      reportCount: 6,
      person: personRecord("thealexample"),
    },
  };
}

/**
 * Answers from the fictional records, so requests by id (a mention, a hover card) resolve. Anyone
 * else is missing, and live views never change.
 */
const transport: Transport = {
  fetchById: async (type, ids) =>
    type === "Person"
      ? PEOPLE.flatMap((key) => (ids.includes(personId(key)) ? [personRecord(key)] : []))
      : type === "Team" && ids.includes(TEAM_ID)
        ? [teamRecord()]
        : type === "GitHubItem"
          ? ids.map((id) => ({
              __typename: type,
              id,
              kind: "pull",
              repository: String(id).split("#")[0],
              number: Number(String(id).split("#")[1]),
              title: "Example pull request",
              state: "open",
              url: `https://github.com/${String(id).replace("#", "/pull/")}`,
              author: "namey",
            }))
          : type === "WikiLink"
            ? ids.map((id) => ({
                __typename: type,
                id,
                title: "Example wiki page",
                siteName: "Example wiki",
                source: "pages",
              }))
            : [],
  subscribeById: () => () => {},
  fetchQuery: async () => null,
};

const roots = {
  person: clientRoot<{ __typename: "Person"; id: string }, "Person">("Person"),
  team: clientRoot<{ __typename: "Team"; id: string }, "Team">("Team"),
  viewer: clientRoot("Viewer"),
  emoji: clientRoot("Emoji"),
  emojiCatalog: clientRoot("EmojiCatalog"),
  githubItem: clientRoot("GitHubItem"),
  wikiLink: clientRoot("WikiLink"),
};

const fate = createClient<[typeof roots, Record<never, never>]>({
  roots,
  transport,
  types: [
    { type: "Person", fields: { team: { type: "Team" } } },
    { type: "TeamLead", fields: { person: { type: "Person" } } },
    { type: "Team", fields: { lead: { type: "TeamLead" } } },
    { type: "Viewer" },
    { type: "Emoji" },
    { type: "EmojiCatalog" },
    { type: "GitHubItem" },
    { type: "WikiLink" },
  ],
});

/** A fictional person as a page names them with their team: `PersonName`'s views together. */
export const DemoNameView = view<Person>()({ ...PersonNameView, ...PersonTeamView, id: true });

// Written up front for the views the demos read, so they draw in the server render too.
for (const each of [
  PersonRowView,
  PersonCardView,
  PersonChatDmView,
  ProfileEditView,
  DemoNameView,
]) {
  const plan = getSelectionPlan(each, null);
  for (const key of PEOPLE) {
    fate.write("Person", personRecord(key), plan.paths, plan);
  }
}
const teamPlan = getSelectionPlan(TeamRowView, null);
fate.write("Team", teamRecord(), teamPlan.paths, teamPlan);

const noAction = { with: () => async () => ({ error: null, result: null }) };
const actionsOf = () => new Proxy({}, { get: () => noAction });
Object.defineProperty(fate, "actions", { value: new Proxy({}, { get: actionsOf }) });

/** The client to give `FateClient` around a demo. */
export const demoFate = fate;

/** A fictional person as a ref to `PersonRowView`, for `PersonRow`, `PersonGrid`, and the like. */
export function demoPerson(key: PreviewPersonKey): PersonRef {
  return fate.ref("Person", personId(key), PersonRowView);
}

/** A fictional person as `PersonName` reads them with their team, for its `team` demo. */
export function demoNamed(key: PreviewPersonKey) {
  return fate.ref("Person", personId(key), DemoNameView);
}

/** A fictional person's username, for components that look someone up by it. */
export function demoUsername(key: PreviewPersonKey): string {
  return personId(key);
}

/** A fictional person as a ref to `ProfileEditView`, for `ProfileActions`. */
export function demoProfile(key: PreviewPersonKey) {
  return fate.ref("Person", personId(key), ProfileEditView);
}

/** The fictional team, led by Alex Ample, as a ref to `TeamRowView`. */
export function demoTeam() {
  return fate.ref("Team", TEAM_ID, TeamRowView);
}
