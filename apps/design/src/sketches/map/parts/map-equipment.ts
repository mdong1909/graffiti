import type { EquipmentItem } from "@graffiti/shared/estate-map/estate.ts";

import { ISSUES } from "../../issues/parts/estate-issues";
import {
  EQUIPMENT,
  formatEventDay,
  getEventBadge,
  listEvents,
  listHistory,
  listNext,
  listProblems,
} from "../../maintenance/parts/estate-equipment";

const EVENTS = listEvents(ISSUES);

/** What Maintenance knows about an item: what's next for it, its open issues and when it was last done. */
export const findEquipment = (id: string | undefined) => {
  const equipment = EQUIPMENT.find((each) => each.id === id);

  if (!equipment) {
    return null;
  }

  return {
    ...equipment,
    next: listNext(EVENTS, equipment.id),
    problems: listProblems(ISSUES, equipment.id),
    lastDone: listHistory(equipment, ISSUES).find(({ kind }) => kind === "done"),
  };
};

/** Every item in Maintenance, with when it's next due. */
export const MAP_EQUIPMENT: ReadonlyArray<EquipmentItem> = EQUIPMENT.map(({ id, name }) => {
  const due = listNext(EVENTS, id).filter(({ state }) => state !== "ends");
  const [next] = due;

  return {
    id,
    name,
    summary: next && (getEventBadge(next)?.label ?? formatEventDay(next)),
    isOverdue: due.some(({ state }) => state === "overdue"),
  };
});
