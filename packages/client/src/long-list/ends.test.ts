import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { ListEnds } from "./ends.ts";
import type { LoadRows } from "./ends.ts";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

/** A list whose end stays in view, so it asks for more whenever it may, as `LongListController` does. */
const listWith = (load: LoadRows) => {
  const failures: Array<boolean> = [];
  let asks = 0;

  const ask = () =>
    void ends.load("after", () => {
      asks += 1;

      return load();
    });
  const ends = new ListEnds((_, failed) => {
    failures.push(failed);

    if (!failed) {
      ask();
    }
  });

  ask();

  return {
    ends,
    ask,
    countAsks: () => asks,
    hasFailed: () => failures.at(-1) ?? false,
  };
};

describe("ListEnds", () => {
  it("asks again for a page that came back with no rows and no error", async () => {
    const list = listWith(async () => {});

    await vi.advanceTimersByTimeAsync(499);
    expect(list.countAsks()).toBe(1);

    await vi.advanceTimersByTimeAsync(1);
    expect(list.countAsks()).toBe(2);
    expect(list.hasFailed()).toBe(false);
  });

  it("says it failed after three pages with nothing, and asks no more until it's retried", async () => {
    const list = listWith(async () => {});

    await vi.advanceTimersByTimeAsync(60_000);
    expect(list.countAsks()).toBe(3);
    expect(list.hasFailed()).toBe(true);

    list.ends.retry("after");
    await vi.advanceTimersByTimeAsync(0);
    expect(list.countAsks()).toBe(4);
    expect(list.hasFailed()).toBe(false);
  });

  it("doesn't ask twice for a page whose rows arrived", async () => {
    const list = listWith(async () => {});

    await vi.advanceTimersByTimeAsync(100);
    list.ends.changed();
    await vi.advanceTimersByTimeAsync(60_000);

    expect(list.countAsks()).toBe(1);
  });

  it("doesn't ask a server that refuses again by itself", async () => {
    const list = listWith(async () => {
      throw new Error("refused");
    });

    await vi.advanceTimersByTimeAsync(60_000);
    list.ask();
    await vi.advanceTimersByTimeAsync(0);

    expect(list.countAsks()).toBe(1);
    expect(list.hasFailed()).toBe(true);
  });
});
