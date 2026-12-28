/** What is or was in an item's place. Days are `YYYY-MM-DD`, null when nobody said. */
type EquipmentUnit = {
  id: string;
  serialNumber: string;
  installedOn: string | null;
  /** Null for the one that's there now. */
  replacedOn: string | null;
};

export type EquipmentItem = {
  id: string;
  name: string;
  location: string;
  retiredOn: string | null;
  /** The one there now, then the ones before it, the last first. */
  units: ReadonlyArray<EquipmentUnit>;
};

export type EquipmentFile = {
  /** The link's own id: a file can be on several things. */
  id: string;
  fileId: string;
  name: string;
  /** Null when it covers the whole tile. */
  itemId: string | null;
  /** Set when it's only about what was there then, like a warranty. */
  unitId: string | null;
};

export type EquipmentCategory = { id: string; name: string };

/** One tile: a single thing, or several of the same. */
export type Equipment = {
  id: string;
  name: string;
  icon: string;
  location: string;
  /** From the estate's own list, by name. */
  categories: ReadonlyArray<EquipmentCategory>;
  vendor: string | null;
  vendorId: string | null;
  model: string;
  notes: string;
  /** Null when its items say how many there are. */
  count: number | null;
  retiredOn: string | null;
  /** A single thing has one, which isn't shown. */
  items: ReadonlyArray<EquipmentItem>;
  files: ReadonlyArray<EquipmentFile>;
};

/** What a panel is about: all of a tile, or one of its items. */
export type FoundEquipment = {
  equipment: Equipment;
  item: EquipmentItem | null;
};

/** The ones that are told apart, retired ones last. */
export const listItems = ({ items }: Equipment) =>
  items.length > 1
    ? [...items].sort(
        (one, other) => Number(one.retiredOn !== null) - Number(other.retiredOn !== null),
      )
    : [];

/** A single thing's own item, which holds its serial number. */
export const getOnlyItem = ({ items }: Equipment) => (items.length === 1 ? items[0] : null);

export const countEquipment = ({ count, items }: Equipment) =>
  count ?? items.filter(({ retiredOn }) => retiredOn === null).length;

export const getCurrentUnit = ({ units }: EquipmentItem) =>
  units.find(({ replacedOn }) => replacedOn === null) ?? null;

/** What a tile says under its name, "3 · Gym". */
export const describeEquipment = (equipment: Equipment) => {
  const isSeveral = equipment.count !== null || equipment.items.length > 1;

  return [isSeveral && `${countEquipment(equipment)}`, equipment.location]
    .filter(Boolean)
    .join(" · ");
};

/** A tile or one of its items, by its id. */
export const findEquipment = (
  everything: ReadonlyArray<Equipment>,
  id: string | null,
): FoundEquipment | null => {
  for (const equipment of everything) {
    if (equipment.id === id) {
      return { equipment, item: null };
    }

    const item = equipment.items.find((each) => each.id === id);

    if (item) {
      return { equipment, item: equipment.items.length > 1 ? item : null };
    }
  }

  return null;
};

/**
 * What a panel is about that has a place on the map: its item, or a tile whose things aren't told apart. A tile put there
 * before they were stays. Null when it isn't there and can't be.
 */
export const findOnMap = ({ equipment, item }: FoundEquipment, mapped: ReadonlyArray<string>) => {
  const about = item ?? getOnlyItem(equipment);
  const mappedId = [about?.id, item ? undefined : equipment.id].find(
    (id) => id !== undefined && mapped.includes(id),
  );

  if (mappedId !== undefined) {
    return { id: mappedId, isMapped: true };
  }

  const id = about?.id ?? (equipment.count === null ? undefined : equipment.id);
  const isRetired = equipment.retiredOn !== null || (about?.retiredOn ?? null) !== null;

  return id === undefined || isRetired ? null : { id, isMapped: false };
};

/** What covers a tile covers its items. What is about one item shows on the tile and on no other item. */
export const listFiles = ({ equipment, item }: FoundEquipment) =>
  equipment.files.filter(({ itemId }) => !item || itemId === null || itemId === item.id);

export type EquipmentOrder = "name" | "location";

export const EQUIPMENT_ORDERS: ReadonlyArray<{ value: EquipmentOrder; label: string }> = [
  { value: "name", label: "A to Z" },
  { value: "location", label: "Location" },
];

/** `everything` comes from A to Z, and stays so within a place. Tiles without a place come last. */
export const sortEquipment = (
  everything: ReadonlyArray<Equipment>,
  order: EquipmentOrder,
): ReadonlyArray<Equipment> =>
  order === "name"
    ? everything
    : everything.toSorted(
        (one, other) =>
          Number(one.location === "") - Number(other.location === "") ||
          places.compare(one.location, other.location),
      );

// People type the same place as "Gym" and "gym".
const places = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

/** "Treadmill 4" for the fourth of the treadmills. */
export const suggestItemName = (name: string, number: number) => {
  const words = name.trim();

  if (words === "") {
    return `${number}`;
  }

  return `${words.replace(/ies$/i, "y").replace(/([^s])s$/i, "$1")} ${number}`;
};
