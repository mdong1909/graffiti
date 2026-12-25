import { ISSUES } from "../../issues/parts/estate-issues";
import {
  EQUIPMENT,
  listEvents,
  listHistory,
  listNext,
  listProblems,
} from "../../maintenance/parts/estate-equipment";
import type { ShownMarker } from "./estate";
import type { Marker } from "./map-file";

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

/** The items that aren't on the map yet, and the one being changed. */
export const listEquipmentToAdd = (
  markers: ReadonlyArray<Pick<Marker, "equipmentId">>,
  currentId: string | undefined,
) => {
  const placed = new Set(markers.map(({ equipmentId }) => equipmentId));

  return EQUIPMENT.filter(({ id }) => id === currentId || !placed.has(id));
};

export const describeMarker = (marker: Marker): ShownMarker => {
  switch (marker.kind) {
    case "camera":
      return { ...marker, label: marker.name ?? "Camera", isOverdue: false };
    case "note":
      return { ...marker, label: marker.note ?? "Note", isOverdue: false };
    case "equipment": {
      const equipment = findEquipment(marker.equipmentId);

      return {
        ...marker,
        label: equipment?.name ?? "Not in Maintenance",
        isOverdue: equipment?.next.some(({ state }) => state === "overdue") === true,
      };
    }
  }
};
