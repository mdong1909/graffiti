import { addDays } from "../../../estate/days";
import { VIEWER } from "../../../estate/settings/people";
import { TODAY } from "../../files/parts/filed-contracts";
import { DEFAULT_OWNER } from "./estate-issues";
import type { Issue, IssueEntry } from "./estate-issues";

export type EstateProject = {
  id: string;
  name: string;
  isClosed: boolean;
  /** Names in full, as registered. */
  vendors: ReadonlyArray<string>;
};

const PAINTERS = "Second Coat Example Painters & Waterproofing Contractors Pte. Ltd.";
const CONSULTANTS = "Straight Edge Example Building Consultants (Singapore) Pte. Ltd.";
const SCAFFOLDERS = "Steady Placeholder Scaffolding and Access Specialists LLP";
const TILERS = "Loose Tile Demo Co";
const LIFTS = "Uppity Example Lifts and Escalators Engineering Pte. Ltd.";

export const REPAIRS_ID = "repairs";

/** One with four vendors, some with long names, and one with a single vendor. */
export const PROJECTS: ReadonlyArray<EstateProject> = [
  {
    id: REPAIRS_ID,
    name: "Repairs and repainting 2027",
    isClosed: false,
    vendors: [PAINTERS, CONSULTANTS, SCAFFOLDERS, TILERS],
  },
  {
    id: "lifts",
    name: "Lift 2 works",
    isClosed: false,
    vendors: [LIFTS],
  },
];

export const findProject = (id: string | null | undefined) =>
  PROJECTS.find((project) => project.id === id);

const ago = (days: number) => addDays(TODAY, -days);

const say = (
  by: string,
  vendor: string | undefined,
  days: number,
  text: string,
  files?: ReadonlyArray<string>,
): IssueEntry => ({
  id: `${by}-${days}`,
  kind: "comment",
  by,
  vendor,
  on: ago(days),
  text,
  isUpdate: true,
  files,
});

const opened = (by: string, days: number): IssueEntry => ({
  id: `opened-${days}`,
  kind: "event",
  by,
  on: ago(days),
  text: `${by} opened it`,
  isUpdate: false,
});

const BLANK = {
  description: "",
  dueOn: "",
  categories: ["R&R 2027"],
  followers: [],
  files: [],
  links: [],
  equipmentIds: [],
  visit: null,
} satisfies Partial<Issue>;

export const UPDATES_NUMBER = 52;

/** The projects' own issues, beside the estate's others. */
export const PROJECT_ISSUES: ReadonlyArray<Issue> = [
  {
    ...BLANK,
    number: UPDATES_NUMBER,
    title: "Weekly updates on the repainting",
    description: "What was done each week, and what comes next.",
    status: "DOING",
    owner: DEFAULT_OWNER,
    projectId: REPAIRS_ID,
    vendors: [PAINTERS, CONSULTANTS, SCAFFOLDERS],
    sharedWith: [CONSULTANTS],
    followers: [VIEWER],
    files: ["Block A colours.pdf"],
    entries: [
      opened("Casey Example", 15),
      say(
        "Edgy Fakename",
        CONSULTANTS,
        8,
        "Week 1: the ramp is washed. Painting starts on Monday.",
      ),
      say("Casey Example", undefined, 7, "Thanks. Will the ramp stay open?"),
      say(
        "Coaty Sampleton",
        PAINTERS,
        1,
        "Yes. Two coats are on, and the third goes on this week.",
        ["Block A colours.pdf"],
      ),
    ],
  },
  {
    ...BLANK,
    number: 51,
    title: "Loose tiles by the Block A lift",
    status: "TODO",
    owner: DEFAULT_OWNER,
    projectId: REPAIRS_ID,
    vendors: [TILERS],
    files: ["Cracked tile.jpg"],
    entries: [
      opened("Casey Example", 6),
      say("Tiley McDemo", TILERS, 3, "Three are loose, and one is cracked. We can come on Friday."),
    ],
  },
  {
    ...BLANK,
    number: 50,
    title: "Agree where the scaffolding goes",
    status: "DONE",
    owner: DEFAULT_OWNER,
    projectId: REPAIRS_ID,
    vendors: [SCAFFOLDERS],
    files: ["Scaffolding plan.pdf"],
    entries: [
      opened("Casey Example", 20),
      say(
        "Steady Mockman",
        SCAFFOLDERS,
        14,
        "The plan is approved, with the entrance kept clear.",
        ["Scaffolding plan.pdf"],
      ),
    ],
  },
  {
    ...BLANK,
    number: 49,
    title: "Fit the new door motor on lift 2",
    status: "TODO",
    owner: DEFAULT_OWNER,
    categories: ["Lifts"],
    projectId: "lifts",
    vendors: [LIFTS],
    entries: [
      opened("Casey Example", 5),
      say("Uppity Fakeman", LIFTS, 4, "The part arrives on 8 January."),
    ],
  },
];
