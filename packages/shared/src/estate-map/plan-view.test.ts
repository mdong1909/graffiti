import { describe, expect, it } from "vite-plus/test";

import {
  fromFrame,
  getTurn,
  getWholeView,
  ignoreSmallTurn,
  isWholeView,
  MAX_SCALE,
  moveView,
  toFrame,
} from "./plan-view.ts";
import type { PlanView } from "./plan-view.ts";
import type { Point } from "./shapes.ts";

const FRAME = { left: -100, top: 0, width: 400, height: 200 };
const TURNED: PlanView = { middle: [40, 60], scale: 2, degrees: 30 };

const round = ([x, y]: Point) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000];

describe("toFrame", () => {
  it("leaves the whole map as it was drawn", () => {
    expect(round(toFrame(getWholeView(FRAME), FRAME, [12, 34]))).toEqual([12, 34]);
  });

  it("turns clockwise and enlarges around the middle", () => {
    const view: PlanView = { middle: [100, 100], scale: 2, degrees: 90 };

    expect(round(toFrame(view, FRAME, [110, 100]))).toEqual([100, 120]);
  });

  it("is undone by fromFrame", () => {
    expect(round(fromFrame(TURNED, FRAME, toFrame(TURNED, FRAME, [7, 9])))).toEqual([7, 9]);
  });
});

describe("moveView", () => {
  it("takes the spot under a finger to where the finger goes, while it spreads and turns", () => {
    const held = fromFrame(TURNED, FRAME, [120, 90]);
    const moved = moveView(TURNED, FRAME, {
      from: [120, 90],
      to: [150, 70],
      zoom: 1.5,
      degrees: 25,
    });

    expect(round(toFrame(moved, FRAME, held))).toEqual([150, 70]);
    expect(moved.scale).toBe(3);
    expect(moved.degrees).toBe(55);
  });

  it("can't lose the map or enlarge it without end", () => {
    const view = getWholeView(FRAME);

    expect(moveView(view, FRAME, { from: [0, 0], to: [9999, 9999] }).middle).toEqual([-100, 0]);
    expect(moveView(view, FRAME, { from: [0, 0], to: [0, 0], zoom: 99 }).scale).toBe(MAX_SCALE);
  });

  it("is the whole map again after a full turn", () => {
    let view = getWholeView(FRAME);

    for (let turn = 0; turn < 8; turn += 1) {
      view = moveView(view, FRAME, { from: [100, 100], to: [100, 100], degrees: 45 });
    }

    expect(isWholeView(view, FRAME)).toBe(true);
  });
});

describe("getTurn", () => {
  it("goes the short way around", () => {
    expect(getTurn(170, -170)).toBe(20);
    expect(getTurn(-170, 170)).toBe(-20);
  });
});

describe("ignoreSmallTurn", () => {
  it("leaves a pinch straight until it's clearly a turn, and then doesn't jump", () => {
    expect(Math.abs(ignoreSmallTurn(-8))).toBe(0);
    expect(ignoreSmallTurn(13)).toBe(1);
    expect(ignoreSmallTurn(-40)).toBe(-28);
  });
});
