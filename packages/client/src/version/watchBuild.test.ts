import { beforeEach, describe, expect, it, onTestFinished, vi } from "vite-plus/test";

import { watchBuild } from "./watchBuild.ts";

const MINUTE = 60_000;

const createPage = () => {
  const page: EventTarget & { visibilityState: DocumentVisibilityState } = Object.assign(
    new EventTarget(),
    { visibilityState: "visible" as const },
  );

  const setVisibility = (state: DocumentVisibilityState) => {
    page.visibilityState = state;
    page.dispatchEvent(new Event("visibilitychange"));
  };

  return { page, setVisibility };
};

const watch = (answers: Array<string | null | Error>) => {
  const { page, setVisibility } = createPage();
  const seen: Array<string> = [];

  const stop = watchBuild({
    page,
    fetchBuild: async () => {
      const answer = answers.shift() ?? null;

      if (answer instanceof Error) {
        throw answer;
      }

      return answer;
    },
    onBuild: (build) => seen.push(build),
  });

  onTestFinished(stop);

  return { seen, setVisibility, stop };
};

describe("watchBuild", () => {
  beforeEach(() => {
    vi.useFakeTimers();

    return () => {
      vi.useRealTimers();
    };
  });

  it("reports the server's build every two minutes", async () => {
    const { seen } = watch(["old", "new"]);

    await vi.advanceTimersByTimeAsync(2 * MINUTE);
    expect(seen).toEqual(["old"]);

    await vi.advanceTimersByTimeAsync(2 * MINUTE);
    expect(seen).toEqual(["old", "new"]);
  });

  it("keeps asking after a failed or empty answer", async () => {
    const { seen } = watch([new TypeError("Failed to fetch"), null, "new"]);

    await vi.advanceTimersByTimeAsync(6 * MINUTE);

    expect(seen).toEqual(["new"]);
  });

  it("doesn't ask while hidden, and asks as soon as the tab is shown again", async () => {
    const { seen, setVisibility } = watch(["new"]);

    setVisibility("hidden");
    await vi.advanceTimersByTimeAsync(10 * MINUTE);
    expect(seen).toEqual([]);

    setVisibility("visible");
    await vi.advanceTimersByTimeAsync(0);
    expect(seen).toEqual(["new"]);
  });

  it("asks once when tabs are switched back and forth quickly", async () => {
    const { seen, setVisibility } = watch(["first", "second"]);

    await vi.advanceTimersByTimeAsync(MINUTE);
    setVisibility("hidden");
    setVisibility("visible");
    setVisibility("hidden");
    setVisibility("visible");
    await vi.advanceTimersByTimeAsync(0);

    expect(seen).toEqual(["first"]);
  });

  it("says nothing once stopped, even when an answer was on its way", async () => {
    const { page, setVisibility } = createPage();
    const seen: Array<string> = [];
    const answer = Promise.withResolvers<string>();

    const stop = watchBuild({
      page,
      fetchBuild: async () => await answer.promise,
      onBuild: (build) => seen.push(build),
    });

    await vi.advanceTimersByTimeAsync(MINUTE);
    setVisibility("visible");
    stop();
    answer.resolve("new");
    await vi.advanceTimersByTimeAsync(10 * MINUTE);

    expect(seen).toEqual([]);
  });
});
