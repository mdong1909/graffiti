import { describe, expect, it } from "vite-plus/test";

import { MAP_EQUIPMENT } from "./map-equipment";

describe("MAP_EQUIPMENT", () => {
  it("says what has an overdue issue", () => {
    expect(MAP_EQUIPMENT.find(({ id }) => id === "pool")).toMatchObject({
      name: "Pool filter",
      isOverdue: true,
    });
    expect(MAP_EQUIPMENT.find(({ id }) => id === "barrier")?.isOverdue).toBe(false);
  });

  it("has the items that are told apart rather than their tile", () => {
    const ids = MAP_EQUIPMENT.map(({ id }) => id);

    expect(ids).toContain("lift-2");
    expect(ids).not.toContain("lifts");
  });
});
