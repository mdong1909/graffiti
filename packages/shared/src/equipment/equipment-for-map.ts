import type { Equipment, EquipmentItem } from "./equipment.ts";

/** Something that can have a place on the map. */
export type EquipmentForMap = {
  /** An item's, or a tile's whose things aren't told apart. */
  id: string;
  name: string;
  icon: string;
  /** What it's one of and where it is, "Treadmills · Gym". */
  summary: string;
  /** Retired, or a tile whose things have been told apart since: it can stay on the map, but can't be put there. */
  isPast: boolean;
};

type MappableTile = Pick<Equipment, "id" | "name" | "icon" | "location" | "count" | "retiredOn"> & {
  items: ReadonlyArray<Pick<EquipmentItem, "id" | "name" | "location" | "retiredOn">>;
};

/** Each item, and each tile as a whole, from A to Z. */
export const listEquipmentForMap = (
  everything: ReadonlyArray<MappableTile>,
): Array<EquipmentForMap> =>
  everything
    .flatMap((tile) => {
      const { id, name, icon, location, count, retiredOn, items } = tile;
      const isRetired = retiredOn !== null;
      const isOnly = items.length === 1;

      return [
        {
          id,
          name,
          icon,
          summary: describe([isRetired && "Retired", count !== null && `${count}`, location]),
          isPast: isRetired || items.length > 0,
        },
        ...items.map((item) => {
          const isPast = isRetired || item.retiredOn !== null;

          return {
            id: item.id,
            name: isOnly ? name : item.name,
            icon,
            summary: describe([isPast && "Retired", !isOnly && name, item.location || location]),
            isPast,
          };
        }),
      ];
    })
    .sort((one, other) => names.compare(one.name, other.name));

const describe = (words: ReadonlyArray<string | false>) => words.filter(Boolean).join(" · ");

const names = new Intl.Collator("en", { numeric: true });
