import type { EntryLine } from "@graffiti/shared/table/entry-lines.ts";
import type { BadgeTone } from "@graffiti/ui/Badge";
import type { DayMark } from "@graffiti/ui/tables/DayGrid";

type ContractStatus = keyof typeof CONTRACT_STATUSES;

export type Contract = {
  id: string;
  title: string;
  vendor: string;
  category: string;
  status: ContractStatus;
  /** What it costs in a year, in dollars. */
  yearly: number;
  endsOn: Date;
};

export const CONTRACT_STATUSES = {
  expiring: { label: "Ending soon", tone: "warning" },
  signing: { label: "Out for signing", tone: "info" },
  active: { label: "Active", tone: "positive" },
  draft: { label: "Draft", tone: "neutral" },
} satisfies Record<string, { label: string; tone: BadgeTone }>;

const CONTRACT_ROWS: ReadonlyArray<
  readonly [
    title: string,
    vendor: string,
    category: string,
    status: ContractStatus,
    yearly: number,
    endsOn: string,
  ]
> = [
  ["Housekeeping 2027", "Spotless Example Cleaning", "Cleaning", "signing", 184_800, "2027-12-31"],
  ["Landscaping", "Leafy Example Gardens", "Grounds", "active", 62_400, "2027-06-30"],
  ["Pest control", "Bugs Be Gone Example", "Grounds", "expiring", 9600, "2027-01-15"],
  ["Lift maintenance", "Up And Down Example Lifts", "Building", "expiring", 73_200, "2027-01-31"],
  ["Security guards", "Watchful Example Security", "Security", "active", 246_000, "2027-09-30"],
  ["Pool servicing", "Clearwater Example Pools", "Grounds", "active", 21_600, "2027-04-30"],
  ["Fire alarm testing", "Ring Ring Example Alarms", "Building", "draft", 14_400, "2028-01-31"],
  ["Gate servicing", "Open Sesame Example Gates", "Security", "signing", 8400, "2028-02-28"],
  ["Carpet cleaning", "Fluffy Example Carpets", "Cleaning", "active", 6200, "2027-03-31"],
  ["Refuse collection", "Bin There Example Haulage", "Cleaning", "active", 38_400, "2027-08-31"],
  ["Window cleaning", "Streak Free Example", "Cleaning", "active", 19_800, "2027-05-31"],
  ["Tree pruning", "Branch Out Example", "Grounds", "active", 12_600, "2027-07-31"],
  ["Playground checks", "Swing Safe Example", "Grounds", "active", 4800, "2027-10-31"],
  ["Roof inspection", "Top Floor Example", "Building", "active", 5400, "2027-09-15"],
];

export const CONTRACTS = CONTRACT_ROWS.map(
  ([title, vendor, category, status, yearly, endsOn], index): Contract => ({
    id: `c${index + 1}`,
    title,
    vendor,
    category,
    status,
    yearly,
    endsOn: new Date(`${endsOn}T12:00:00Z`),
  }),
);

export const PRICE_LINES: ReadonlyArray<EntryLine> = [
  { id: 1, cells: { item: "Cleaner, weekday shift", quantity: "12", rate: "1850" } },
  { id: 2, cells: { item: "Cleaner, weekend shift", quantity: "4", rate: "980.50" } },
  { id: 3, cells: { item: "Refuse chute wash", quantity: "2", rate: "420 each" } },
  { id: 4, cells: { item: "Carpet shampoo", quantity: "1" } },
];

export const DAYS = Array.from({ length: 14 }, (_, index) => `2026-12-${index + 10}`);

const MARKS: Record<string, DayMark> = {
  P: { state: "present", detail: "08:51 to 18:04" },
  L: { state: "late", minutes: 20, detail: "09:20 to 18:12" },
  M: { state: "late", minutes: 45, detail: "09:45 to 18:30" },
  A: { state: "absent", detail: "Absent" },
  V: { state: "leave", detail: "On leave" },
};

/** One letter a day, in the order of `DAYS`. A dot is a day off. */
const ROSTER = [
  ["Pat Placeholder", "PP..PPPPP..PPP"],
  ["Sam Sample", "PL..PPMPP..PPP"],
  ["Lee Lorem", "PP..VVVVV..PLM"],
  ["Casey Example", "PPP.PPAPPP.PP."],
  ["Robin Testperson", "..PP.PPPP.PPPP"],
] as const;

export const ATTENDANCE = ROSTER.map(([name, days]) => ({
  id: name,
  name,
  marks: days.split("").map((letter) => MARKS[letter] ?? null),
}));
