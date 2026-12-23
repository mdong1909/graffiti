import { describe, expect, it } from "vite-plus/test";

import type { SketchModule } from "./sketch";
import { groupSketches, listSketches } from "./sketch";

const module = (order: number, alternativesFor?: string): SketchModule => ({
  sketch: {
    title: `Sketch ${order}`,
    summary: "",
    tradeOff: "",
    status: "draft",
    alternativesFor,
    order,
  },
  Sketch: () => null,
});

describe("listSketches", () => {
  it("takes the tool and address from the file's path, in the sketches' own order", () => {
    const sketches = listSketches({
      "./feed/by-day.tsx": module(2),
      "./feed/by-thing.tsx": module(1),
    });

    expect(sketches.map(({ tool, name, href }) => [tool, name, href])).toEqual([
      ["feed", "by-thing", "/tools/feed/by-thing"],
      ["feed", "by-day", "/tools/feed/by-day"],
    ]);
  });
});

describe("groupSketches", () => {
  it("puts alternatives for the same thing together and leaves other sketches alone", () => {
    const groups = groupSketches(
      listSketches({
        "./forms/outline.tsx": module(1, "Long form"),
        "./forms/steps.tsx": module(2),
        "./forms/folding.tsx": module(3, "Long form"),
      }),
    );

    expect(groups.map(({ title, sketches }) => [title, sketches.map(({ name }) => name)])).toEqual([
      ["Long form", ["outline", "folding"]],
      ["Sketch 2", ["steps"]],
    ]);
  });
});
