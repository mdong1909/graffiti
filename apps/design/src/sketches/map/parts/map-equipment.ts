import { listEquipmentForMap } from "@graffiti/shared/equipment/equipment-for-map.ts";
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

/** What can go on the map, as the app lists it. */
export const MAP_EQUIPMENT: ReadonlyArray<EquipmentItem> = listEquipmentForMap(EQUIPMENT).map(
  (each) => ({
    ...each,
    href: "/tools/equipment",
    isOverdue: false,
  }),
);

/** The same with how each stands, once Issues can be about equipment. */
export const MAP_EQUIPMENT_WITH_ISSUES: ReadonlyArray<EquipmentItem> = MAP_EQUIPMENT.map((each) => {
  const openIssues = describePinned(each.id)?.openIssues ?? [];

  return {
    ...each,
    summary: describeOpen(openIssues.length) ?? each.summary,
    isOverdue: hasOverdue(openIssues),
  };
});
