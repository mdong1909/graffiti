import { describe, expect, it } from "vite-plus/test";

import {
  EMPTY_UNDO_HISTORY,
  recordChange,
  redoChange,
  rewriteHistory,
  undoChange,
} from "./undo-history.ts";
import type { UndoHistory } from "./undo-history.ts";

describe("undoChange and redoChange", () => {
  it("step back through the changes and forward again", () => {
    const history = record("a", "b");

    const first = undoChange(history, "c");
    expect(first).toEqual({ value: "b", history: { past: ["a"], future: ["c"] } });

    const second = undoChange(first?.history ?? history, "b");
    expect(second).toEqual({ value: "a", history: { past: [], future: ["c", "b"] } });

    expect(redoChange(second?.history ?? history, "a")).toEqual({
      value: "b",
      history: { past: ["a"], future: ["c"] },
    });
  });

  it("have nothing to go to without a change", () => {
    expect(undoChange(EMPTY_UNDO_HISTORY, "a")).toBeNull();
    expect(redoChange(record("a"), "b")).toBeNull();
  });
});

describe("recordChange", () => {
  it("drops what was undone", () => {
    expect(recordChange({ past: ["a"], future: ["c"] }, "b")).toEqual({
      past: ["a", "b"],
      future: [],
    });
  });

  it("forgets the oldest change after a hundred", () => {
    const values = Array.from({ length: 101 }, (_, index) => String(index));

    const { past } = record(...values);

    expect(past).toHaveLength(100);
    expect(past[0]).toBe("1");
  });
});

describe("rewriteHistory", () => {
  it("leaves out the steps that would no longer change anything", () => {
    const history = {
      past: [[], [1], [1, 2]],
      future: [
        [1, 2, 3, 4],
        [1, 2, 3],
      ],
    };

    expect(
      rewriteHistory(history, [1, 3], (numbers) => numbers.filter((number) => number !== 2)),
    ).toEqual({ past: [[], [1]], future: [[1, 3, 4]] });
  });
});

const record = (...values: Array<string>) => {
  let history: UndoHistory<string> = EMPTY_UNDO_HISTORY;

  for (const value of values) {
    history = recordChange(history, value);
  }

  return history;
};
