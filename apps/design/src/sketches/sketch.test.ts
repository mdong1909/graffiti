import { describe, expect, it } from "vite-plus/test";

import type { SketchModule } from "./sketch";
import { listSketches } from "./sketch";

const module = (order: number): SketchModule => ({
  sketch: {
    title: `Sketch ${order}`,
    summary: "",
    tradeOff: "",
    status: "draft",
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
