import type { BadgeTone } from "@graffiti/ui/Badge";

import {
  addDays,
  addMonths,
  daysBetween,
  formatDays,
  formatShortDay,
  getMonth,
  joinNames,
} from "../../../estate/days";
import { TODAY } from "../../files/parts/filed-contracts";
import type { Issue } from "../../issues/parts/estate-issues";

export type Equipment = {
  id: string;
  name: string;
  location: string;
  vendor: string;
  model: string;
  serial: string;
  notes: string;
  /** Before what the sketch's own issues add. The latest first. */
  history: ReadonlyArray<HistoryLine>;
};

export type HistoryLine = {
  on: string;
  kind: "done" | "missed" | "replaced";
  text: string;
};

type Schedule = {
  id: string;
  name: string;
  everyMonths: number;
  /** When the first cycle that isn't done is due. */
  nextOn: string;
  equipmentIds: ReadonlyArray<string>;
  isLegal?: boolean;
  /** The issue its first cycle opened, once it's near enough. */
  issue?: number;
  /** A cycle done this month, by its due date. */
  doneThisMonth?: string;
};

export type EquipmentFile = {
  name: string;
  kind: "contract" | "warranty" | "certificate" | "manual";
  /** Empty when it doesn't end. */
  endsOn: string;
  equipmentIds: ReadonlyArray<string>;
};

export type TimelineEvent = {
  id: string;
  /** What every cycle of it shares, for a row of its own. */
  seriesId: string;
  on: string;
  title: string;
  /** The equipment it's about. */
  about: string;
  state: "done" | "overdue" | "open" | "planned" | "ends";
  issue: number | null;
  equipmentIds: ReadonlyArray<string>;
};

const ITEMS: ReadonlyArray<Equipment> = [
  {
    id: "barrier",
    name: "Car park barrier",
    location: "Main gate",
    vendor: "Gatekeep Sample Systems",
    model: "Raise-o-matic 3",
    serial: "",
    notes: "",
    history: [{ on: "2026-11-02", kind: "done", text: "Serviced" }],
  },
  {
    id: "extinguishers",
    name: "Extinguishers, Block A",
    location: "Block A, every level",
    vendor: "Extinguish Example Engineering",
    model: "",
    serial: "",
    notes: "24 of them, inspected together.",
    history: [
      { on: "2026-02-12", kind: "done", text: "Inspected" },
      { on: "2026-02-12", kind: "replaced", text: "Replaced the one on level 3" },
      { on: "2025-02-10", kind: "done", text: "Inspected" },
    ],
  },
  {
    id: "fire-alarm",
    name: "Fire alarm panel",
    location: "Guardhouse",
    vendor: "Extinguish Example Engineering",
    model: "Panel 9000",
    serial: "FA-0000-01",
    notes: "",
    history: [{ on: "2026-10-21", kind: "done", text: "Tested" }],
  },
  {
    id: "insurance",
    name: "Building insurance",
    location: "",
    vendor: "Just In Case Example Insurance",
    model: "",
    serial: "",
    notes: "",
    history: [{ on: "2026-03-27", kind: "done", text: "Renewed" }],
  },
  {
    id: "structure",
    name: "Building structure",
    location: "All blocks",
    vendor: "",
    model: "",
    serial: "",
    notes: "An engineer has to inspect it every 10 years.",
    history: [{ on: "2021-04-28", kind: "done", text: "Inspected" }],
  },
  {
    id: "generator",
    name: "Standby generator",
    location: "Basement 1",
    vendor: "Sparky Placeholder Power",
    model: "Hum 250",
    serial: "SG-0000-07",
    notes: "",
    history: [{ on: "2026-09-16", kind: "done", text: "Serviced" }],
  },
  {
    id: "lift-1",
    name: "Lift 1",
    location: "Block A",
    vendor: "Up and Down Lifts Example",
    model: "Riser 5",
    serial: "UD-0000-11",
    notes: "",
    history: [
      { on: "2026-12-07", kind: "done", text: "Serviced" },
      { on: "2026-11-05", kind: "done", text: "Serviced" },
    ],
  },
  {
    id: "lift-2",
    name: "Lift 2",
    location: "Block B",
    vendor: "Up and Down Lifts Example",
    model: "Riser 5",
    serial: "UD-0000-12",
    notes: "",
    history: [
      { on: "2026-12-07", kind: "done", text: "Serviced" },
      { on: "2026-11-05", kind: "done", text: "Serviced" },
      { on: "2026-10-05", kind: "missed", text: "Servicing missed, due Oct 5" },
      { on: "2026-09-04", kind: "done", text: "Serviced" },
      { on: "2026-06-03", kind: "done", text: "Yearly inspection" },
      { on: "2026-01-30", kind: "replaced", text: "Replaced the door motor" },
    ],
  },
  {
    id: "lift-3",
    name: "Lift 3",
    location: "Block C",
    vendor: "Up and Down Lifts Example",
    model: "Riser 5",
    serial: "UD-0000-13",
    notes: "",
    history: [
      { on: "2026-12-07", kind: "done", text: "Serviced" },
      { on: "2026-11-05", kind: "done", text: "Serviced" },
    ],
  },
  {
    id: "pool",
    name: "Pool filter",
    location: "Pool deck",
    vendor: "Splash Sample Services",
    model: "",
    serial: "",
    notes: "",
    history: [{ on: "2026-11-20", kind: "done", text: "Serviced" }],
  },
  {
    id: "pump-1",
    name: "Water pump 1",
    location: "Basement 1",
    vendor: "Drip Example Pumps",
    model: "Gush 40",
    serial: "WP-0000-01",
    notes: "",
    history: [
      { on: "2026-09-11", kind: "done", text: "Serviced" },
      { on: "2026-08-14", kind: "replaced", text: "Replaced the pump" },
    ],
  },
  {
    id: "pump-2",
    name: "Water pump 2",
    location: "Basement 1",
    vendor: "Drip Example Pumps",
    model: "Gush 40",
    serial: "WP-0000-02",
    notes: "",
    history: [{ on: "2026-09-11", kind: "done", text: "Serviced" }],
  },
  {
    id: "tanks",
    name: "Water tanks",
    location: "Roof",
    vendor: "Drip Example Pumps",
    model: "",
    serial: "",
    notes: "",
    history: [{ on: "2026-04-22", kind: "done", text: "Cleaned" }],
  },
];

/** From A to Z. */
export const EQUIPMENT = ITEMS.toSorted((a, b) => a.name.localeCompare(b.name));

const SCHEDULES: ReadonlyArray<Schedule> = [
  {
    id: "lifts",
    name: "Service the lifts",
    everyMonths: 1,
    nextOn: "2027-01-05",
    equipmentIds: ["lift-1", "lift-2", "lift-3"],
    isLegal: true,
    issue: 44,
    doneThisMonth: "2026-12-05",
  },
  {
    id: "pool",
    name: "Service the pool filter",
    everyMonths: 1,
    nextOn: "2026-12-20",
    equipmentIds: ["pool"],
    issue: 43,
  },
  {
    id: "pumps",
    name: "Service the water pumps",
    everyMonths: 3,
    nextOn: "2026-12-10",
    equipmentIds: ["pump-1", "pump-2"],
    issue: 41,
  },
  {
    id: "fire-alarm",
    name: "Test the fire alarm",
    everyMonths: 3,
    nextOn: "2027-01-20",
    equipmentIds: ["fire-alarm"],
  },
  {
    id: "barrier",
    name: "Service the car park barrier",
    everyMonths: 3,
    nextOn: "2027-02-01",
    equipmentIds: ["barrier"],
  },
  {
    id: "extinguishers",
    name: "Inspect the fire extinguishers",
    everyMonths: 12,
    nextOn: "2027-02-10",
    equipmentIds: ["extinguishers"],
    issue: 39,
  },
  {
    id: "generator",
    name: "Service the generator",
    everyMonths: 6,
    nextOn: "2027-03-15",
    equipmentIds: ["generator"],
  },
  {
    id: "insurance",
    name: "Renew the building insurance",
    everyMonths: 12,
    nextOn: "2027-03-31",
    equipmentIds: ["insurance"],
  },
  {
    id: "tanks",
    name: "Clean the water tanks",
    everyMonths: 12,
    nextOn: "2027-04-20",
    equipmentIds: ["tanks"],
  },
  {
    id: "lift-inspection",
    name: "Yearly lift inspection",
    everyMonths: 12,
    nextOn: "2027-06-02",
    equipmentIds: ["lift-1", "lift-2", "lift-3"],
    isLegal: true,
  },
  {
    id: "structure",
    name: "Inspect the building’s structure",
    everyMonths: 120,
    nextOn: "2031-04-28",
    equipmentIds: ["structure"],
    isLegal: true,
  },
];

export const EQUIPMENT_FILES: ReadonlyArray<EquipmentFile> = [
  {
    name: "Lift maintenance contract",
    kind: "contract",
    endsOn: "2027-01-09",
    equipmentIds: ["lift-1", "lift-2", "lift-3"],
  },
  {
    name: "Lift 2 door motor warranty",
    kind: "warranty",
    endsOn: "2027-01-30",
    equipmentIds: ["lift-2"],
  },
  {
    name: "Lift 2 certificate 2026",
    kind: "certificate",
    endsOn: "",
    equipmentIds: ["lift-2"],
  },
  {
    name: "Riser 5 manual",
    kind: "manual",
    endsOn: "",
    equipmentIds: ["lift-1", "lift-2", "lift-3"],
  },
  {
    name: "Fire alarm testing",
    kind: "contract",
    endsOn: "2027-05-31",
    equipmentIds: ["fire-alarm", "extinguishers"],
  },
  {
    name: "Pool servicing contract",
    kind: "contract",
    endsOn: "2027-06-30",
    equipmentIds: ["pool"],
  },
  {
    name: "Water pump 1 warranty",
    kind: "warranty",
    endsOn: "2027-08-14",
    equipmentIds: ["pump-1"],
  },
];

/** A year from this month. */
export const YEAR_END = addDays(addMonths(`${getMonth(TODAY)}-01`, 12), -1);

/** What's overdue, everything in the year, and the next of what comes later than that, in order. */
export const listEvents = (issues: ReadonlyArray<Issue>): Array<TimelineEvent> =>
  [
    ...SCHEDULES.flatMap((schedule) => listCycles(schedule, issues)),
    ...EQUIPMENT_FILES.flatMap(listEnding),
  ].toSorted((a, b) => a.on.localeCompare(b.on));

const listCycles = (schedule: Schedule, issues: ReadonlyArray<Issue>): Array<TimelineEvent> => {
  const { id, name, everyMonths, nextOn, equipmentIds, issue = null, doneThisMonth } = schedule;
  const opened = issues.find(({ number }) => number === issue);
  const isDone = opened?.status === "done";
  // An item that's already done waits for the next cycle, while the visit stays open for the rest.
  const doneIds = opened?.visit?.items.flatMap((item) => (item.doneOn === "" ? [] : [item.id]));
  const leftIds = isDone ? equipmentIds : equipmentIds.filter((each) => !doneIds?.includes(each));

  const toEvent = (
    on: string,
    state: TimelineEvent["state"],
    itemIds = equipmentIds,
  ): TimelineEvent => ({
    id: `${id}-${on}`,
    seriesId: id,
    on,
    title: name,
    about: describeEquipment(itemIds),
    state,
    issue: on === nextOn ? issue : null,
    equipmentIds: itemIds,
  });

  const later = Array.from({ length: Math.ceil(12 / everyMonths) }, (_, index) =>
    addMonths(nextOn, (index + 1) * everyMonths),
  ).filter((on, index) => index === 0 || on <= YEAR_END);

  return [
    ...(doneThisMonth ? [toEvent(doneThisMonth, "done")] : []),
    toEvent(nextOn, issue === null ? "planned" : getOpenState(isDone, nextOn), leftIds),
    ...later.map((on) => toEvent(on, "planned")),
  ];
};

const listEnding = ({ name, endsOn, equipmentIds }: EquipmentFile): Array<TimelineEvent> =>
  endsOn === ""
    ? []
    : [
        {
          id: name,
          seriesId: name,
          on: endsOn,
          title: name,
          about: describeEquipment(equipmentIds),
          state: "ends",
          issue: null,
          equipmentIds,
        },
      ];

const getOpenState = (isDone: boolean, on: string) => {
  if (isDone) {
    return "done";
  }

  return on < TODAY ? "overdue" : "open";
};

/** What's left to come for one item, one line for each kind. */
export const listNext = (events: ReadonlyArray<TimelineEvent>, equipmentId: string) => {
  const seen = new Set<string>();

  return events.filter(({ state, seriesId, equipmentIds }) => {
    if (state === "done" || !equipmentIds.includes(equipmentId) || seen.has(seriesId)) {
      return false;
    }

    seen.add(seriesId);

    return true;
  });
};

/** Its open issues, apart from regular servicing. */
export const listProblems = (issues: ReadonlyArray<Issue>, equipmentId: string) =>
  issues.filter(
    ({ status, visit, equipmentIds }) =>
      status !== "done" && visit === null && equipmentIds.includes(equipmentId),
  );

/** Its own history, with the visits recorded here on top. */
export const listHistory = (
  equipment: Equipment,
  issues: ReadonlyArray<Issue>,
): ReadonlyArray<HistoryLine> => {
  const recorded = issues.flatMap(({ title, visit }): Array<HistoryLine> => {
    const item = visit?.items.find(({ id }) => id === equipment.id);

    return item && item.doneOn !== "" && !equipment.history.some(({ on }) => on === item.doneOn)
      ? [{ on: item.doneOn, kind: "done", text: title }]
      : [];
  });

  return [...recorded, ...equipment.history].toSorted((a, b) => b.on.localeCompare(a.on));
};

export const EVENT_LOOKS = {
  done: { label: "Done", color: "positive" },
  overdue: { label: "Overdue", color: "red" },
  open: { label: "Open", color: "blue" },
  planned: { label: "Planned", color: "gray" },
  ends: { label: "Contract or warranty ends", color: "yellow" },
} as const;

/** What stands out about it. Planned servicing goes unsaid. */
export const getEventBadge = ({
  state,
  on,
}: Pick<TimelineEvent, "state" | "on">): { label: string; tone: BadgeTone } | null => {
  switch (state) {
    case "overdue":
      return { label: `${formatDays(daysBetween(on, TODAY))} overdue`, tone: "danger" };
    case "open":
      return { label: "Open", tone: "info" };
    default:
      return null;
  }
};

export const formatEventDay = ({ on, state }: Pick<TimelineEvent, "on" | "state">) =>
  `${state === "ends" ? "Ends" : "Due"} ${formatShortDay(on, TODAY)}`;

const describeEquipment = (ids: ReadonlyArray<string>) =>
  joinNames(EQUIPMENT.flatMap(({ id, name }) => (ids.includes(id) ? [name] : [])));
