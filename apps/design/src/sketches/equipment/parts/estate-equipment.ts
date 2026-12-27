import { findEquipment as findIn } from "@graffiti/shared/equipment/equipment.ts";
import type { Equipment, FoundEquipment } from "@graffiti/shared/equipment/equipment.ts";
import type { EquipmentIconName } from "@graffiti/shared/equipment/icons.ts";

import { ESTATE_CATEGORIES } from "../../files/parts/estate-categories";
import { TODAY } from "../../files/parts/filed-contracts";
import { isOverdue } from "../../issues/parts/estate-issues";
import type { Issue } from "../../issues/parts/estate-issues";

type ListedEquipment = {
  id: string;
  name: string;
  icon: EquipmentIconName;
  location: string;
  /** The id of one of the estate's categories. */
  category?: string;
  /** How many there are. */
  count: number;
  /** The ones that are told apart. Empty for a single thing, and for ones that are only counted. */
  items: ReadonlyArray<ListedItem>;
  vendor?: string;
  model?: string;
  serial?: string;
  notes?: string;
};

type ListedItem = {
  id: string;
  name: string;
  location: string;
  serial?: string;
};

type ListedFile = {
  name: string;
  /** Tiles or items. */
  equipmentIds: ReadonlyArray<string>;
};

const listExtinguishers = (): Array<ListedItem> =>
  ["A", "B", "C"].flatMap((block) =>
    Array.from({ length: 8 }, (_, index) => ({
      id: `extinguisher-${block.toLowerCase()}-${index + 1}`,
      name: `Block ${block}, level ${index + 1}`,
      location: "By the lift",
    })),
  );

const EVERYTHING: ReadonlyArray<ListedEquipment> = [
  {
    id: "barrier",
    name: "Car park barrier",
    icon: "barrier",
    location: "Main gate",
    category: "security",
    count: 1,
    items: [],
    vendor: "Gatekeep Sample Systems",
    model: "Raise-o-matic 3",
  },
  {
    id: "defibrillators",
    name: "Defibrillators",
    icon: "defibrillator",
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
    icon: "extinguisher",
    location: "Every level",
    category: "fire-safety",
    count: 24,
    items: listExtinguishers(),
    vendor: "Extinguish Example Engineering",
  },
  {
    id: "fire-alarm",
    name: "Fire alarm panel",
    icon: "alarm",
    location: "Guardhouse",
    category: "fire-safety",
    count: 1,
    items: [],
    vendor: "Extinguish Example Engineering",
    model: "Panel 9000",
    serial: "FA-0000-01",
  },
  {
    id: "generator",
    name: "Standby generator",
    icon: "power",
    location: "Basement 1",
    category: "building-repairs",
    count: 1,
    items: [],
    vendor: "Sparky Placeholder Power",
    model: "Hum 250",
    serial: "SG-0000-07",
  },
  {
    id: "lifts",
    name: "Lifts",
    icon: "elevator",
    location: "Every block",
    category: "lifts",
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
    icon: "chair",
    location: "Pool deck",
    count: 16,
    items: [],
    model: "Recline 2",
    notes: "Four spares are in the store by the guardhouse.",
  },
  {
    id: "parasols",
    name: "Parasols",
    icon: "umbrella",
    location: "Pool deck",
    count: 8,
    items: [],
  },
  {
    id: "pool",
    name: "Pool filter",
    icon: "pool",
    location: "Pool deck",
    count: 1,
    items: [],
    vendor: "Splash Sample Services",
  },
  {
    id: "pumps",
    name: "Water pumps",
    icon: "engine",
    location: "Basement 1",
    category: "building-repairs",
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
    icon: "water",
    location: "Roof",
    category: "building-repairs",
    count: 2,
    items: [],
    vendor: "Drip Example Pumps",
  },
  {
    id: "treadmills",
    name: "Treadmills",
    icon: "treadmill",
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
    icon: "water",
    location: "Gym and pool deck",
    count: 2,
    items: [],
  },
  {
    id: "weights",
    name: "Weights bench",
    icon: "barbell",
    location: "Gym",
    count: 1,
    items: [],
    vendor: "Sweat Sample Fitness",
  },
];

const EQUIPMENT_FILES: ReadonlyArray<ListedFile> = [
  {
    name: "Lift maintenance contract",
    equipmentIds: ["lifts"],
  },
  {
    name: "Lift 2 door motor warranty",
    equipmentIds: ["lift-2"],
  },
  {
    name: "Lift 2 certificate 2026",
    equipmentIds: ["lift-2"],
  },
  {
    name: "Riser 5 manual",
    equipmentIds: ["lifts"],
  },
  {
    name: "Treadmill warranty",
    equipmentIds: ["treadmills"],
  },
  {
    name: "Jog 200 manual",
    equipmentIds: ["treadmills"],
  },
  {
    name: "Fire alarm testing",
    equipmentIds: ["fire-alarm", "extinguishers"],
  },
  {
    name: "Pool servicing contract",
    equipmentIds: ["pool"],
  },
  {
    name: "Water pump 1 warranty",
    equipmentIds: ["pump-1"],
  },
];

const toItem = ({ id, name, location, serial = "" }: ListedItem) => ({
  id,
  name,
  location,
  retiredOn: null,
  units: [{ id: `${id}-unit`, serialNumber: serial, installedOn: null, replacedOn: null }],
});

export const pickCategories = (ids: ReadonlyArray<string>) =>
  ESTATE_CATEGORIES.filter(({ id }) => ids.includes(id)).map(({ id, name }) => ({ id, name }));

const toEquipment = (listed: ListedEquipment): Equipment => {
  const { id, name, icon, location, count, items, vendor = null, model = "", notes = "" } = listed;
  const isCounted = count > 1 && items.length === 0;

  return {
    id,
    name,
    icon,
    location,
    categories: pickCategories(listed.category === undefined ? [] : [listed.category]),
    vendor,
    vendorId: vendor,
    model,
    notes,
    count: isCounted ? count : null,
    retiredOn: null,
    items:
      count === 1
        ? [toItem({ id: `${id}-only`, name, location: "", serial: listed.serial })]
        : items.map(toItem),
    files: EQUIPMENT_FILES.flatMap((file) =>
      file.equipmentIds
        .filter((about) => about === id || items.some((item) => item.id === about))
        .map((about) => ({
          id: `${file.name} ${about}`,
          fileId: file.name,
          name: file.name,
          itemId: about === id ? null : about,
          unitId: null,
        })),
    ),
  };
};

/** From A to Z. */
export const EQUIPMENT = EVERYTHING.map(toEquipment).toSorted((a, b) =>
  a.name.localeCompare(b.name),
);

export const LINKABLE_FILES = EQUIPMENT_FILES.map(({ name }) => ({ id: name, name }));

/** A tile or one of its items, by its id. */
export const findEquipment = (id: string | null | undefined) => findIn(EQUIPMENT, id ?? null);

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
      .filter(({ status }) => status !== "DONE")
      .toSorted((a, b) => (a.dueOn || LAST).localeCompare(b.dueOn || LAST)),
    past: about
      .filter(({ status }) => status === "DONE")
      .toSorted((a, b) => getClosedOn(b).localeCompare(getClosedOn(a))),
  };
};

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
