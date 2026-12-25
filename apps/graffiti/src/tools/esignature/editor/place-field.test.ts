import { describe, expect, it } from "vite-plus/test";

import { findPlaceNear, getNewFieldBox, getNewFieldSize } from "./place-field";

describe("getNewFieldSize", () => {
  it("keeps a field's share of the page when it's zoomed", () => {
    expect(getNewFieldSize(800)).toEqual({ width: 90, height: 30 });
    expect(getNewFieldSize(1600)).toEqual({ width: 180, height: 60 });
  });

  it("stays big enough to touch on a phone", () => {
    expect(getNewFieldSize(360)).toEqual({ width: 64, height: 22 });
  });
});

describe("getNewFieldBox", () => {
  it("centers the field on the point, as percentages of a page that has scrolled", () => {
    const page = { x: 100, y: -500, width: 800, height: 1000 };

    expect(getNewFieldBox(page, { x: 545, y: 15 })).toEqual({
      positionX: 50,
      positionY: 50,
      width: 11.25,
      height: 3,
    });
  });
});

describe("findPlaceNear", () => {
  const short = { x: 100, y: 50, width: 800, height: 200 };
  const next = { x: 100, y: 500, width: 800, height: 1000 };

  it("takes the point itself on the page that's there", () => {
    expect(findPlaceNear([short, next], 700)).toEqual({ pageIndex: 1, point: { x: 500, y: 700 } });
  });

  it("keeps the field whole on the nearest page when the point is between two or below the last", () => {
    expect(findPlaceNear([short, next], 300)).toEqual({ pageIndex: 0, point: { x: 500, y: 235 } });
    expect(findPlaceNear([short], 450)).toEqual({ pageIndex: 0, point: { x: 500, y: 235 } });
  });

  it("is null before any page has loaded", () => {
    expect(findPlaceNear([], 450)).toBeNull();
  });
});
