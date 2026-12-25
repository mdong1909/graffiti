import { describe, expect, it } from "vite-plus/test";

import { describeMarker, listEquipmentToAdd } from "./map-equipment";
import type { Marker } from "./map-file";

const PIN: Marker = {
  id: "pin",
  kind: "equipment",
  equipmentId: "pool",
  floorId: "ground",
  at: [0, 0],
};

describe("describeMarker", () => {
  it("takes equipment's name and whether it's overdue from Maintenance", () => {
    expect(describeMarker(PIN)).toMatchObject({ label: "Pool filter", isOverdue: true });
  });

  it("still names a pin whose item Maintenance doesn't have", () => {
    expect(describeMarker({ ...PIN, equipmentId: "gone" })).toMatchObject({
      label: "Not in Maintenance",
      isOverdue: false,
    });
  });
});

const listIds = (currentId?: string) =>
  listEquipmentToAdd([PIN, { equipmentId: "barrier" }], currentId).map(({ id }) => id);

describe("listEquipmentToAdd", () => {
  it("leaves out what is on the map, except the item being changed", () => {
    expect(listIds()).not.toContain("pool");
    expect(listIds("pool")).toContain("pool");
    expect(listIds("pool")).not.toContain("barrier");
  });
});
