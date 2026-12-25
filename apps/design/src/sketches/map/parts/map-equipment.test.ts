import { describe, expect, it } from "vite-plus/test";

import { MAP_EQUIPMENT } from "./map-equipment";

describe("MAP_EQUIPMENT", () => {
  it("says what is overdue in Maintenance", () => {
    expect(MAP_EQUIPMENT.find(({ id }) => id === "pool")).toMatchObject({
      name: "Pool filter",
      isOverdue: true,
    });
    expect(MAP_EQUIPMENT.find(({ id }) => id === "barrier")?.isOverdue).toBe(false);
  });
});
