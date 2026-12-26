import { SERVER_CLOCK } from "@graffiti/shared/time/time.ts";
import { describe, expect, it } from "vite-plus/test";

import { activityHeatmap, activityLevels, blendColors, heatmapCells } from "./activityHeatmap.ts";

const SOURCES = [
  { id: "files", label: "Files", color: "orange" },
  { id: "issues", label: "Issues", color: "indigo" },
  { id: "map", label: "Map", color: "lime" },
] as const;

const YEAR = { start: "2026-01-04", end: "2026-12-30" };

describe("activityHeatmap", () => {
  it("colors the busy days, says what each tool did, and names only the tools with something", () => {
    const { fills, counts, legend, activeDays, weeks } = activityHeatmap(
      {
        ...YEAR,
        days: [
          { date: "2026-03-01", source: "files", count: 3 },
          { date: "2026-03-01", source: "issues", count: 1 },
          { date: "2026-03-02", source: "issues", count: 1 },
        ],
      },
      SOURCES,
      SERVER_CLOCK.region,
    );

    expect(activeDays).toBe(2);
    expect(weeks).toBe(52);
    expect([...fills.keys()]).toEqual(["2026-03-01", "2026-03-02"]);
    expect(fills.get("2026-03-01")).toContain("75.0%");
    expect(counts.get("2026-03-01")).toEqual(["Files 3", "Issues 1"]);
    expect(legend.map(({ id }) => id)).toEqual(["files", "issues"]);
  });

  it("leaves out days outside the year and tools it doesn't know", () => {
    const { activeDays, legend } = activityHeatmap(
      {
        ...YEAR,
        days: [
          { date: "2027-01-01", source: "files", count: 1 },
          { date: "2026-05-01", source: "gone", count: 1 },
        ],
      },
      SOURCES,
      SERVER_CLOCK.region,
    );

    expect(activeDays).toBe(0);
    expect(legend).toEqual([]);
  });
});

describe("activityLevels", () => {
  it("shades by quartile, so one huge day doesn't wash out the rest", () => {
    expect(activityLevels([1, 2, 3, 4, 500])).toEqual([1, 1, 2, 3, 4]);
    expect(activityLevels([2, 2])).toEqual([1, 1]);
    expect(activityLevels([])).toEqual([]);
  });
});

describe("blendColors", () => {
  it("mixes by how much each did", () => {
    expect(blendColors([{ color: "red", count: 1 }])).toBe("red");
    expect(
      blendColors([
        { color: "red", count: 1 },
        { color: "blue", count: 3 },
      ]),
    ).toBe("color-mix(in oklab, red 25.0%, blue)");
  });
});

describe("heatmapCells", () => {
  it("fills the card, between 8 and 14 pixels a day", () => {
    expect(heatmapCells(300, 53).cellSize).toBe(8);
    expect(heatmapCells(740, 53).cellSize).toBe(11);
    expect(heatmapCells(2000, 53).cellSize).toBe(14);
  });
});
