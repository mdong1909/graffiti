import { describe, expect, it } from "vite-plus/test";

import { MAP_EQUIPMENT_WITH_ISSUES } from "./map-equipment";

describe("MAP_EQUIPMENT_WITH_ISSUES", () => {
  it("says what has an overdue issue", () => {
    expect(MAP_EQUIPMENT_WITH_ISSUES.find(({ id }) => id === "pool-only")).toMatchObject({
      name: "Pool filter",
      isOverdue: true,
    });
    expect(MAP_EQUIPMENT_WITH_ISSUES.find(({ id }) => id === "barrier-only")?.isOverdue).toBe(
      false,
    );
  });
});
