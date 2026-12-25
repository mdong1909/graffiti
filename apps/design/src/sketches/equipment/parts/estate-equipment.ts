import type { Icon } from "@phosphor-icons/react";
import {
  BarbellIcon,
  BarricadeIcon,
  BellRingingIcon,
  ChairIcon,
  DropIcon,
  ElevatorIcon,
  EngineIcon,
  FireExtinguisherIcon,
  HeartbeatIcon,
  LightningIcon,
  PersonSimpleRunIcon,
  SwimmingPoolIcon,
  UmbrellaIcon,
  WavesIcon,
} from "@phosphor-icons/react";

import { TODAY } from "../../files/parts/filed-contracts";
import { isOverdue } from "../../issues/parts/estate-issues";
import type { Issue } from "../../issues/parts/estate-issues";

/** One tile: a single thing, or several of the same. */
export type Equipment = {
  id: string;
  name: string;
  icon: Icon;
  location: string;
  /** How many there are. */
  count: number;
  /** The ones that are told apart. Empty for a single thing, and for ones that are only counted. */
  items: ReadonlyArray<EquipmentItem>;
  vendor?: string;
  model?: string;
  serial?: string;
  notes?: string;
};

type EquipmentItem = {
  id: string;
  name: string;
  location: string;
  serial?: string;
};

/** What a panel is about: all of a tile, or one of its items. */
export type FoundEquipment = {
  equipment: Equipment;
  item: EquipmentItem | null;
};

type EquipmentFile = {
  name: string;
  kind: "contract" | "warranty" | "certificate" | "manual";
  /** Empty when it doesn't end. */
  endsOn: string;
  /** Tiles or items. */
  equipmentIds: ReadonlyArray<string>;
};

const listExtinguishers = (): Array<EquipmentItem> =>
  ["A", "B", "C"].flatMap((block) =>
    Array.from({ length: 8 }, (_, index) => ({
      id: `extinguisher-${block.toLowerCase()}-${index + 1}`,
      name: `Block ${block}, level ${index + 1}`,
      location: "By the lift",
    })),
  );

const EVERYTHING: ReadonlyArray<Equipment> = [
  {
    id: "barrier",
    name: "Car park barrier",
    icon: BarricadeIcon,
    location: "Main gate",
    count: 1,
    items: [],
    vendor: "Gatekeep Sample Systems",
    model: "Raise-o-matic 3",
  },
  {
    id: "defibrillators",
    name: "Defibrillators",
    icon: HeartbeatIcon,
    location: "Guardhouse and gym",
    count: 2,
    items: [
      { id: "defibrillator-1", name: "Defibrillator 1", location: "Guardhouse" },
      { id: "defibrillator-2", name: "Defibrillator 2", location: "Gym" },
    ],
  },
  {
    id: "extinguishers",
    name: "Fire extinguishers",
    icon: FireExtinguisherIcon,
    location: "Every level",
    count: 24,
    items: listExtinguishers(),
    vendor: "Extinguish Example Engineering",
  },
  {
    id: "fire-alarm",
    name: "Fire alarm panel",
    icon: BellRingingIcon,
    location: "Guardhouse",
    count: 1,
    items: [],
    vendor: "Extinguish Example Engineering",
    model: "Panel 9000",
    serial: "FA-0000-01",
  },
  {
    id: "generator",
    name: "Standby generator",
    icon: LightningIcon,
    location: "Basement 1",
    count: 1,
    items: [],
    vendor: "Sparky Placeholder Power",
    model: "Hum 250",
    serial: "SG-0000-07",
  },
  {
    id: "lifts",
    name: "Lifts",
    icon: ElevatorIcon,
    location: "Every block",
    count: 3,
    items: [
      { id: "lift-1", name: "Lift 1", location: "Block A", serial: "UD-0000-11" },
      { id: "lift-2", name: "Lift 2", location: "Block B", serial: "UD-0000-12" },
      { id: "lift-3", name: "Lift 3", location: "Block C", serial: "UD-0000-13" },
    ],
    vendor: "Up and Down Lifts Example",
    model: "Riser 5",
  },
  {
    id: "lounge-chairs",
    name: "Lounge chairs",
    icon: ChairIcon,
    location: "Pool deck",
    count: 16,
    items: [],
    model: "Recline 2",
    notes: "Four spares are in the store by the guardhouse.",
  },
  {
    id: "parasols",
    name: "Parasols",
    icon: UmbrellaIcon,
    location: "Pool deck",
    count: 8,
    items: [],
  },
  {
    id: "pool",
    name: "Pool filter",
    icon: SwimmingPoolIcon,
    location: "Pool deck",
    count: 1,
    items: [],
    vendor: "Splash Sample Services",
  },
  {
    id: "pumps",
    name: "Water pumps",
    icon: EngineIcon,
    location: "Basement 1",
    count: 2,
    items: [
      { id: "pump-1", name: "Water pump 1", location: "Basement 1", serial: "WP-0000-01" },
      { id: "pump-2", name: "Water pump 2", location: "Basement 1", serial: "WP-0000-02" },
    ],
    vendor: "Drip Example Pumps",
    model: "Gush 40",
  },
  {
    id: "tanks",
    name: "Water tanks",
    icon: WavesIcon,
    location: "Roof",
    count: 2,
    items: [],
    vendor: "Drip Example Pumps",
  },
  {
    id: "treadmills",
    name: "Treadmills",
    icon: PersonSimpleRunIcon,
    location: "Gym",
    count: 3,
    items: [
      { id: "treadmill-1", name: "Treadmill 1", location: "By the window", serial: "TM-0000-31" },
      { id: "treadmill-2", name: "Treadmill 2", location: "By the window", serial: "TM-0000-32" },
      { id: "treadmill-3", name: "Treadmill 3", location: "By the door", serial: "TM-0000-45" },
    ],
    vendor: "Sweat Sample Fitness",
    model: "Jog 200",
  },
  {
    id: "water-coolers",
    name: "Water coolers",
    icon: DropIcon,
    location: "Gym and pool deck",
    count: 2,
    items: [],
  },
  {
    id: "weights",
    name: "Weights bench",
    icon: BarbellIcon,
    location: "Gym",
    count: 1,
    items: [],
    vendor: "Sweat Sample Fitness",
  },
];

/** From A to Z. */
export const EQUIPMENT = EVERYTHING.toSorted((a, b) => a.name.localeCompare(b.name));

const EQUIPMENT_FILES: ReadonlyArray<EquipmentFile> = [
  {
    name: "Lift maintenance contract",
    kind: "contract",
    endsOn: "2027-01-09",
    equipmentIds: ["lifts"],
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
    equipmentIds: ["lifts"],
  },
  {
    name: "Treadmill warranty",
    kind: "warranty",
    endsOn: "2028-03-01",
    equipmentIds: ["treadmills"],
  },
  {
    name: "Jog 200 manual",
    kind: "manual",
    endsOn: "",
    equipmentIds: ["treadmills"],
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

/** A tile or one of its items, by its id. */
export const findEquipment = (id: string | null | undefined): FoundEquipment | null => {
  for (const equipment of EQUIPMENT) {
    if (equipment.id === id) {
      return { equipment, item: null };
    }

    const item = equipment.items.find((each) => each.id === id);

    if (item) {
      return { equipment, item };
    }
  }

  return null;
};

/**
 * The ids that something about it can name. What covers a whole tile covers each item, and a tile has what is
 * about any of its items.
 */
const listIds = ({ equipment, item }: FoundEquipment) =>
  item ? [item.id, equipment.id] : [equipment.id, ...equipment.items.map(({ id }) => id)];

const isAbout = (found: FoundEquipment, equipmentIds: ReadonlyArray<string>) =>
  listIds(found).some((id) => equipmentIds.includes(id));

/** What needs doing, the first due on top, and what was done, the latest on top. */
export const splitIssues = (issues: ReadonlyArray<Issue>, found: FoundEquipment) => {
  const about = issues.filter(({ equipmentIds }) => isAbout(found, equipmentIds));

  return {
    open: about
      .filter(({ status }) => status !== "done")
      .toSorted((a, b) => (a.dueOn || LAST).localeCompare(b.dueOn || LAST)),
    past: about
      .filter(({ status }) => status === "done")
      .toSorted((a, b) => getClosedOn(b).localeCompare(getClosedOn(a))),
  };
};

export const listFiles = (found: FoundEquipment) =>
  EQUIPMENT_FILES.filter(({ equipmentIds }) => isAbout(found, equipmentIds));

/** The day it was last serviced, or empty. */
export const getLastServiced = (issues: ReadonlyArray<Issue>, found: FoundEquipment) => {
  const ids = listIds(found);
  const days = issues.flatMap(({ visit }) =>
    (visit?.items ?? []).flatMap(({ id, doneOn }) => (ids.includes(id) ? [doneOn] : [])),
  );

  return days.toSorted().at(-1) ?? "";
};

export const hasOverdue = (issues: ReadonlyArray<Issue>) =>
  issues.some((issue) => isOverdue(issue, TODAY));

/** "3 · Gym", or only the place of a single thing. */
export const describeEquipment = ({ count, location }: Pick<Equipment, "count" | "location">) =>
  [count > 1 ? String(count) : "", location].filter((part) => part !== "").join(" · ");

export const matchesWords = ({ name, location, vendor = "", items }: Equipment, words: string) =>
  [
    name,
    location,
    vendor,
    ...items.flatMap((item) => [item.name, item.location, item.serial ?? ""]),
  ]
    .join(" ")
    .toLowerCase()
    .includes(words.trim().toLowerCase());

/** The visit's day for servicing, and otherwise its last entry's. */
const getClosedOn = ({ visit, entries }: Issue) =>
  visit?.items
    .map(({ doneOn }) => doneOn)
    .toSorted()
    .at(-1) ??
  entries.at(-1)?.on ??
  "";

/** After every day, for an issue without a due date. */
const LAST = "9999";
