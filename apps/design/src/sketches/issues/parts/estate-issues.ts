import type { IssueStatus } from "@graffiti/shared/records/enums.ts";
import type { IssueLink } from "@graffiti/ui/issues/IssueLinks";
import { CheckIcon } from "@phosphor-icons/react";

import { addDays, daysBetween, formatShortDay, joinNames } from "../../../estate/days";
import { TODAY } from "../../files/parts/filed-contracts";

export type IssueEntry = {
  id: string;
  kind: "comment" | "event";
  by: string;
  on: string;
  /** A comment's words, or the whole sentence of what happened. */
  text: string;
  /** Says something about progress, which a new title or owner doesn't. */
  isUpdate: boolean;
  files?: ReadonlyArray<string> | undefined;
  /** The company of someone from a vendor. */
  vendor?: string | undefined;
  isEdited?: boolean;
  isDeleted?: boolean;
};

/** One piece of equipment a visit covers. */
export type VisitItem = {
  id: string;
  name: string;
  /** The day it was done, or empty. */
  doneOn: string;
};

export type Issue = {
  number: number;
  title: string;
  description: string;
  status: IssueStatus;
  owner: string;
  /** Empty without one. */
  dueOn: string;
  categories: ReadonlyArray<string>;
  followers: ReadonlyArray<string>;
  files: ReadonlyArray<string>;
  links: ReadonlyArray<IssueLink>;
  /** The oldest first. */
  entries: ReadonlyArray<IssueEntry>;
  /** The equipment it's about. */
  equipmentIds: ReadonlyArray<string>;
  projectId?: string | null;
  /** The ones it involves. */
  vendors?: ReadonlyArray<string>;
  /** The ones it was shared with by itself, apart from its project. */
  sharedWith?: ReadonlyArray<string>;
  /** Only for regular servicing, which a schedule opens. */
  visit: {
    items: ReadonlyArray<VisitItem>;
    /** When the one after this is due. */
    nextOn: string;
  } | null;
};

const QUIET_DAYS = 7;

export const getLastUpdate = ({ entries }: Pick<Issue, "entries">) =>
  entries.findLast(({ isUpdate, isDeleted }) => isUpdate && !isDeleted);

/** The day its week without an update counts from. Servicing needs none until it's due. */
const getWaitingSince = (issue: Issue) => {
  const updatedOn = getLastUpdate(issue)?.on ?? issue.entries[0]?.on ?? TODAY;

  return issue.visit && issue.dueOn > updatedOn ? issue.dueOn : updatedOn;
};

export const getQuietDays = (issue: Issue, today: string) =>
  daysBetween(getWaitingSince(issue), today);

export const isQuiet = (issue: Issue, today: string) =>
  issue.status !== "DONE" && getQuietDays(issue, today) >= QUIET_DAYS;

export const isOverdue = ({ status, dueOn }: Pick<Issue, "status" | "dueOn">, today: string) =>
  status !== "DONE" && dueOn !== "" && dueOn < today;

/** The list's parts, in its order. Each issue is in one. */
export const groupIssues = (issues: ReadonlyArray<Issue>, today: string) => {
  const unfinished = issues.filter(({ status }) => status !== "DONE");
  const moving = unfinished.filter((issue) => !isQuiet(issue, today));

  return {
    quiet: unfinished
      .filter((issue) => isQuiet(issue, today))
      .toSorted((a, b) => getQuietDays(b, today) - getQuietDays(a, today)),
    open: moving
      .filter(({ visit }) => visit === null)
      .toSorted((a, b) => getWaitingSince(b).localeCompare(getWaitingSince(a))),
    servicing: moving
      .filter(({ visit }) => visit !== null)
      .toSorted((a, b) => a.dueOn.localeCompare(b.dueOn)),
    done: issues
      .filter(({ status }) => status === "DONE")
      .toSorted((a, b) => getWaitingSince(b).localeCompare(getWaitingSince(a))),
  };
};

/** The latest news, in a line. */
export const getNews = (issue: Issue) => {
  const last = getLastUpdate(issue);

  if (!last && issue.visit) {
    return joinNames(issue.visit.items.map(({ name }) => name));
  }

  const update = last ?? issue.entries[0];

  if (!update) {
    return "No updates yet";
  }

  return update.kind === "comment" ? `${getFirstName(update.by)}: ${update.text}` : update.text;
};

const getFirstName = (name: string) => name.split(" ")[0] ?? name;

const NAMEY = "Namey McFakerson";
const CASEY = "Casey Example";
const TESTY = "Testy Placeholder";

/** The agent picked in the estate settings, who gets every new issue. */
export const DEFAULT_OWNER = TESTY;

const SAMPLE = "Sample von Demo";

/** The ones with news since the viewer last opened them. */
export const UNREAD_NUMBERS = [45, 46];

const ago = (days: number) => addDays(TODAY, -days);

const said = (
  by: string,
  days: number,
  text: string,
  files?: ReadonlyArray<string>,
): IssueEntry => ({
  id: `${by}-${days}-${text}`,
  kind: "comment",
  by,
  on: ago(days),
  text,
  isUpdate: true,
  files,
});

const did = (by: string, days: number, what: string, isUpdate = false): IssueEntry => ({
  id: `${by}-${days}-${what}`,
  kind: "event",
  by,
  on: ago(days),
  text: `${by} ${what}`,
  isUpdate,
});

const scheduled = (dueOn: string, opened: number): IssueEntry => ({
  id: `schedule-${dueOn}`,
  kind: "event",
  by: "",
  on: ago(opened),
  text: `Opened by the schedule, due ${formatShortDay(dueOn, TODAY)}`,
  isUpdate: false,
});

const EMPTY = {
  description: "",
  dueOn: "",
  categories: [],
  followers: [],
  files: [],
  links: [],
  equipmentIds: [],
  visit: null,
} satisfies Partial<Issue>;

/** Regular servicing that went as planned. */
const serviced = (
  number: number,
  title: string,
  dueOn: string,
  doneOn: string,
  nextOn: string,
  items: ReadonlyArray<Pick<VisitItem, "id" | "name">>,
): Issue => ({
  ...EMPTY,
  number,
  title,
  status: "DONE",
  owner: TESTY,
  dueOn,
  equipmentIds: items.map(({ id }) => id),
  visit: {
    items: items.map((item) => ({ ...item, doneOn })),
    nextOn,
  },
  entries: [
    scheduled(dueOn, daysBetween(dueOn, TODAY) + 14),
    did(
      TESTY,
      daysBetween(doneOn, TODAY),
      `recorded ${joinNames(items.map(({ name }) => name))} as done on ${formatShortDay(doneOn, TODAY)}`,
      true,
    ),
  ],
});

const LIFTS = [
  { id: "lift-1", name: "Lift 1" },
  { id: "lift-2", name: "Lift 2" },
  { id: "lift-3", name: "Lift 3" },
];

export const ISSUES: ReadonlyArray<Issue> = [
  {
    ...EMPTY,
    number: 31,
    title: "Get the car park barrier to read season passes",
    status: "DOING",
    owner: TESTY,
    categories: ["Security"],
    followers: [CASEY],
    equipmentIds: ["barrier"],
    entries: [
      did(CASEY, 34, "opened it"),
      did(TESTY, 30, "moved it to In progress", true),
      said(TESTY, 16, "The vendor will send someone to look at the reader"),
    ],
  },
  {
    ...EMPTY,
    number: 38,
    title: "Choose a painter for the lobbies",
    description:
      "Three lobbies, over a weekend. The council picks from the bids. After #42, so the lifts work that weekend.",
    status: "DOING",
    owner: NAMEY,
    categories: ["R&R 2027"],
    followers: [CASEY, SAMPLE],
    files: ["Paint colours.pdf"],
    links: [
      {
        id: "Lobby painting",
        kind: "tender",
        name: "Lobby painting",
        about: "Closed Dec 12",
        state: "3 bids",
        tone: "neutral",
      },
    ],
    entries: [
      did(CASEY, 25, "opened it"),
      said(NAMEY, 11, "All three bids are open. I’ll put the prices side by side for the council"),
    ],
  },
  {
    ...EMPTY,
    number: 42,
    title: "Replace lift 2’s door sensor",
    description: "The doors reopen two or three times before they close, mostly in the evening.",
    status: "DOING",
    owner: NAMEY,
    dueOn: "2027-01-08",
    categories: ["Lifts"],
    followers: [CASEY, TESTY, SAMPLE],
    files: ["Door sensor.jpg", "Quote for the sensor.pdf"],
    links: [
      {
        id: "Lift 2 sensor replacement",
        kind: "contract",
        name: "Lift 2 sensor replacement",
        about: "Closes this issue once everyone has signed",
        state: "1 of 2 signed",
        tone: "info",
      },
    ],
    equipmentIds: ["lift-2"],
    entries: [
      did(CASEY, 12, "opened it"),
      said(CASEY, 12, "It closed on someone’s trolley this evening", ["Door sensor.jpg"]),
      did(CASEY, 12, "gave it to Namey McFakerson"),
      did(NAMEY, 10, "moved it to In progress", true),
      said(NAMEY, 6, "The quote is in, and it’s under the limit so it needs no tender", [
        "Quote for the sensor.pdf",
      ]),
      {
        ...said(SAMPLE, 5, ""),
        isDeleted: true,
      },
      did(NAMEY, 2, "sent Lift 2 sensor replacement to 2 signers", true),
      said(CASEY, 1, "Signed. Can they come before New Year?"),
    ],
  },
  {
    ...EMPTY,
    number: 45,
    title: "Fix the leak over the Block C stairs",
    status: "TODO",
    owner: DEFAULT_OWNER,
    categories: ["Building repairs"],
    followers: [SAMPLE],
    files: ["Ceiling stain.jpg"],
    entries: [
      did(SAMPLE, 3, "opened it"),
      said(SAMPLE, 3, "The stain has doubled since last week", ["Ceiling stain.jpg"]),
    ],
  },
  {
    ...EMPTY,
    number: 46,
    title: "Replace the lights at the drop-off",
    status: "TODO",
    owner: DEFAULT_OWNER,
    followers: [CASEY],
    entries: [did(CASEY, 1, "opened it")],
  },
  {
    ...EMPTY,
    number: 40,
    title: "Agree the pool’s opening hours for the holidays",
    status: "TODO",
    owner: CASEY,
    dueOn: "2026-12-21",
    followers: [NAMEY],
    entries: [
      did(NAMEY, 14, "opened it"),
      said(CASEY, 4, "Two of us have answered. Waiting for the rest"),
    ],
  },
  {
    ...EMPTY,
    number: 41,
    title: "Service the water pumps",
    status: "TODO",
    owner: TESTY,
    dueOn: "2026-12-10",
    equipmentIds: ["pump-1", "pump-2"],
    visit: {
      items: [
        { id: "pump-1", name: "Water pump 1", doneOn: "" },
        { id: "pump-2", name: "Water pump 2", doneOn: "" },
      ],
      nextOn: "2027-03-10",
    },
    entries: [scheduled("2026-12-10", 27)],
  },
  {
    ...EMPTY,
    number: 43,
    title: "Service the pool filter",
    status: "TODO",
    owner: TESTY,
    dueOn: "2026-12-20",
    equipmentIds: ["pool"],
    visit: {
      items: [{ id: "pool", name: "Pool filter", doneOn: "" }],
      nextOn: "2027-01-20",
    },
    entries: [scheduled("2026-12-20", 17)],
  },
  {
    ...EMPTY,
    number: 44,
    title: "Service the lifts",
    status: "TODO",
    owner: NAMEY,
    dueOn: "2027-01-05",
    equipmentIds: ["lift-1", "lift-2", "lift-3"],
    visit: {
      items: [
        { id: "lift-1", name: "Lift 1", doneOn: "" },
        { id: "lift-2", name: "Lift 2", doneOn: "" },
        { id: "lift-3", name: "Lift 3", doneOn: "" },
      ],
      nextOn: "2027-02-05",
    },
    entries: [scheduled("2027-01-05", 1)],
  },
  {
    ...EMPTY,
    number: 39,
    title: "Inspect the fire extinguishers",
    status: "TODO",
    owner: TESTY,
    dueOn: "2027-02-10",
    equipmentIds: ["extinguishers"],
    visit: {
      items: [{ id: "extinguishers", name: "Fire extinguishers", doneOn: "" }],
      nextOn: "2028-02-10",
    },
    entries: [scheduled("2027-02-10", 13)],
  },
  {
    ...EMPTY,
    number: 36,
    title: "Repair the playground swing",
    status: "DONE",
    owner: TESTY,
    followers: [SAMPLE],
    entries: [
      did(SAMPLE, 26, "opened it"),
      said(TESTY, 9, "New chains are on and tested", ["Swing.jpg"]),
      did(TESTY, 9, "moved it to Done", true),
    ],
  },
  {
    ...EMPTY,
    number: 33,
    title: "Service the lifts",
    status: "DONE",
    owner: NAMEY,
    dueOn: "2026-12-05",
    equipmentIds: ["lift-1", "lift-2", "lift-3"],
    visit: {
      items: [
        { id: "lift-1", name: "Lift 1", doneOn: "2026-12-07" },
        { id: "lift-2", name: "Lift 2", doneOn: "2026-12-07" },
        { id: "lift-3", name: "Lift 3", doneOn: "2026-12-07" },
      ],
      nextOn: "2027-01-05",
    },
    entries: [
      scheduled("2026-12-05", 32),
      did(NAMEY, 16, "recorded Lift 1, Lift 2 and Lift 3 as done on Dec 7", true),
    ],
  },
  {
    ...EMPTY,
    number: 29,
    title: "Renew the pest control contract",
    status: "DONE",
    owner: NAMEY,
    links: [
      {
        id: "Pest control contract",
        kind: "contract",
        name: "Pest control contract",
        about: "Signed Dec 21",
        state: "Signed",
        tone: "positive",
        stateIcon: CheckIcon,
      },
    ],
    entries: [
      did(NAMEY, 40, "opened it"),
      {
        ...did("", 2, "", true),
        text: "Closed it because everyone signed Pest control contract",
      },
    ],
  },
  {
    ...EMPTY,
    number: 47,
    title: "Treadmill 2 stops by itself",
    status: "TODO",
    owner: DEFAULT_OWNER,
    followers: [CASEY],
    equipmentIds: ["treadmill-2"],
    entries: [
      did(CASEY, 0, "opened it"),
      said(CASEY, 0, "It cut out twice this morning, both times after about ten minutes"),
    ],
  },
  serviced(28, "Service the lifts", "2026-11-05", "2026-11-05", "2026-12-05", LIFTS),
  serviced(27, "Service the treadmills", "2026-11-10", "2026-11-12", "2027-05-10", [
    { id: "treadmill-1", name: "Treadmill 1" },
    { id: "treadmill-2", name: "Treadmill 2" },
    { id: "treadmill-3", name: "Treadmill 3" },
  ]),
  serviced(22, "Service the generator", "2026-09-15", "2026-09-16", "2027-03-15", [
    { id: "generator", name: "Standby generator" },
  ]),
  serviced(21, "Service the water pumps", "2026-09-10", "2026-09-11", "2026-12-10", [
    { id: "pump-1", name: "Water pump 1" },
    { id: "pump-2", name: "Water pump 2" },
  ]),
  serviced(14, "Yearly lift inspection", "2026-06-02", "2026-06-03", "2027-06-02", LIFTS),
  {
    ...EMPTY,
    number: 6,
    title: "Replace lift 2’s door motor",
    status: "DONE",
    owner: NAMEY,
    equipmentIds: ["lift-2"],
    entries: [
      did(CASEY, 345, "opened it"),
      said(NAMEY, 327, "The new motor is in, and its warranty is in Files"),
      did(NAMEY, 327, "moved it to Done", true),
    ],
  },
];

/** What `#` offers. Each leads to the page here, which starts from its list. */
export const REFERRED = ISSUES.map(({ number, title }) => ({
  number,
  title,
  href: `/tools/issues/page?issue=${number}`,
}));
