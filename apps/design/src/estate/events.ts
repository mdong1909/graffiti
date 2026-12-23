import type { EventKind } from "./event-kinds";

type Thing = {
  type: string;
  id: string;
  title: string;
};

/** One row of the planned events table, with only the columns a screen reads. */
export type EstateEvent = {
  id: string;
  kind: EventKind;
  /** Copied when written, so it survives the person leaving. Null when the app itself did it. */
  actorName: string | null;
  thing: Thing;
  /** The rest of what the sentence needs, from the event's `data`. */
  detail?: string;
  at: Date;
};

/** The moment the sketches are drawn at, so they look the same whenever they're opened. */
export const NOW = new Date("2026-12-23T15:10:00+08:00");

const HOUSEKEEPING: Thing = { type: "contract", id: "c1", title: "Housekeeping contract 2027" };
const LANDSCAPING: Thing = { type: "contract", id: "c2", title: "Landscaping contract" };
const PEST_CONTROL: Thing = { type: "contract", id: "c3", title: "Pest control contract" };
const LIFTS: Thing = { type: "tender", id: "t1", title: "Lift maintenance" };
const HOUSEKEEPING_TENDER: Thing = { type: "tender", id: "t2", title: "Housekeeping 2027" };

const attendanceOn = (day: string, title: string): Thing => ({
  type: "attendance",
  id: day,
  title,
});

const WEDNESDAY = attendanceOn("2026-12-23", "Attendance on Wednesday");
const TUESDAY = attendanceOn("2026-12-22", "Attendance on Tuesday");
const MONDAY = attendanceOn("2026-12-21", "Attendance on Monday");

const AGENT = "Namey McFakerson";
const COUNCILLOR = "Casey Example";
const CLEANER = "Spotless Example Cleaning";
const STAFF = ["Pat Placeholder", "Sam Sample", "Lee Lorem"];

const at = (time: string) => new Date(`2026-12-${time}:00+08:00`);

const clocked = (
  kind: "attendance.in" | "attendance.out",
  thing: Thing,
  times: ReadonlyArray<string>,
): Array<EstateEvent> =>
  times.map((time, index) => ({
    id: `${kind}-${time}`,
    kind,
    actorName: STAFF[index] ?? null,
    thing,
    at: at(time),
  }));

const UNSORTED: ReadonlyArray<EstateEvent> = [
  {
    id: "e1",
    kind: "esignature.signed",
    actorName: COUNCILLOR,
    thing: HOUSEKEEPING,
    at: at("23T14:52"),
  },
  { id: "e2", kind: "tenders.bid", actorName: null, thing: LIFTS, at: at("23T11:30") },
  {
    id: "e3",
    kind: "esignature.signed",
    actorName: CLEANER,
    thing: HOUSEKEEPING,
    at: at("23T10:05"),
  },
  ...clocked("attendance.in", WEDNESDAY, ["23T08:47", "23T08:51", "23T09:24"]),
  ...clocked("attendance.out", TUESDAY, ["22T18:02", "22T18:04", "22T18:31"]),
  {
    id: "e4",
    kind: "esignature.sent",
    actorName: AGENT,
    thing: HOUSEKEEPING,
    detail: "3 signers",
    at: at("22T16:40"),
  },
  {
    id: "e5",
    kind: "tenders.awarded",
    actorName: null,
    thing: HOUSEKEEPING_TENDER,
    detail: CLEANER,
    at: at("22T15:20"),
  },
  {
    id: "e6",
    kind: "attendance.corrected",
    actorName: AGENT,
    thing: TUESDAY,
    detail: "Lee Lorem’s clock-in to 08:55",
    at: at("22T14:05"),
  },
  { id: "e7", kind: "tenders.bid", actorName: null, thing: LIFTS, at: at("22T13:15") },
  { id: "e8", kind: "tenders.bid", actorName: null, thing: LIFTS, at: at("22T11:00") },
  ...clocked("attendance.in", TUESDAY, ["22T08:49", "22T08:58"]),
  ...clocked("attendance.out", MONDAY, ["21T18:01", "21T18:03", "21T18:10"]),
  {
    id: "e9",
    kind: "documents.filed",
    actorName: null,
    thing: PEST_CONTROL,
    detail: "Contracts",
    at: at("21T17:01"),
  },
  {
    id: "e10",
    kind: "esignature.completed",
    actorName: null,
    thing: PEST_CONTROL,
    at: at("21T17:00"),
  },
  {
    id: "e11",
    kind: "tenders.opened",
    actorName: AGENT,
    thing: LIFTS,
    detail: "8 January",
    at: at("21T10:12"),
  },
  {
    id: "e12",
    kind: "esignature.refused",
    actorName: COUNCILLOR,
    thing: LANDSCAPING,
    detail: "The price differs from the quote",
    at: at("21T09:30"),
  },
  ...clocked("attendance.in", MONDAY, ["21T08:45", "21T08:52", "21T08:59"]),
];

/** Three days on a made-up estate, newest first. */
export const EVENTS: ReadonlyArray<EstateEvent> = UNSORTED.toSorted(
  (a, b) => b.at.getTime() - a.at.getTime(),
);
