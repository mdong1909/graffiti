import type { EquipmentItem } from "@graffiti/shared/estate-map/estate.ts";

import {
  EQUIPMENT,
  findEquipment,
  getLastServiced,
  hasOverdue,
  splitIssues,
} from "../../equipment/parts/estate-equipment";
import { ISSUES } from "../../issues/parts/estate-issues";

/** What the other tools know about a pin's equipment: its vendor, its open issues and when it was last serviced. */
export const describePinned = (id: string | undefined) => {
  const found = findEquipment(id);

  return (
    found && {
      vendor: found.equipment.vendor,
      openIssues: splitIssues(ISSUES, found).open,
      lastServiced: getLastServiced(ISSUES, found),
    }
  );
};

const describeOpen = (count: number) => {
  if (count === 0) {
    return undefined;
  }

  return count === 1 ? "1 open issue" : `${count} open issues`;
};

/** Everything that has a place of its own: each item where they're told apart, and otherwise the whole tile. */
export const MAP_EQUIPMENT: ReadonlyArray<EquipmentItem> = EQUIPMENT.flatMap(
  ({ id, name, items }): ReadonlyArray<Pick<EquipmentItem, "id" | "name">> =>
    items.length > 1 ? items : [{ id, name }],
).map(({ id, name }) => {
  const openIssues = describePinned(id)?.openIssues ?? [];

  return {
    id,
    name,
    summary: describeOpen(openIssues.length),
    isOverdue: hasOverdue(openIssues),
  };
});
