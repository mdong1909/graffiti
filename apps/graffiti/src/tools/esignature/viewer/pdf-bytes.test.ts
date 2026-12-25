import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { createPdfBytes } from "./pdf-bytes";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

/** Answers each fetch with its number, and fails the ones named. */
const makePdfBytes = ({ failing = [] }: { failing?: ReadonlyArray<number> } = {}) => {
  const fetched: Array<string> = [];

  const pdfBytes = createPdfBytes({
    download: async (url) => {
      fetched.push(url);

      if (failing.includes(fetched.length)) {
        throw new Error("Offline");
      }

      return new Uint8Array([fetched.length]);
    },
    holdMs: 1000,
    maxHeld: 2,
  });

  return { ...pdfBytes, fetched };
};

describe("createPdfBytes", () => {
  it("opens a PDF from the fetch that was already under way", async () => {
    const { prepare, take, fetched } = makePdfBytes();

    prepare("/a");
    prepare("/a");

    expect(await take("/a")).toEqual(new Uint8Array([1]));
    expect(fetched).toEqual(["/a"]);
  });

  it("gives each PDF out once, since the viewer empties the bytes", async () => {
    const { prepare, take } = makePdfBytes();

    prepare("/a");
    await take("/a");

    expect(await take("/a")).toEqual(new Uint8Array([2]));
  });

  it("forgets one nobody opened in time", async () => {
    const { prepare, take, fetched } = makePdfBytes();

    prepare("/a");
    vi.advanceTimersByTime(1000);
    await take("/a");

    expect(fetched).toEqual(["/a", "/a"]);
  });

  it("forgets the oldest when too many wait", async () => {
    const { prepare, take, fetched } = makePdfBytes();

    prepare("/a");
    prepare("/b");
    prepare("/c");
    await take("/b");
    await take("/c");
    await take("/a");

    expect(fetched).toEqual(["/a", "/b", "/c", "/a"]);
  });

  it("fetches again when the early fetch failed, and says so when that fails too", async () => {
    const recovering = makePdfBytes({ failing: [1] });

    recovering.prepare("/a");
    expect(await recovering.take("/a")).toEqual(new Uint8Array([2]));

    const offline = makePdfBytes({ failing: [1, 2] });

    offline.prepare("/a");
    await expect(offline.take("/a")).rejects.toThrow("Offline");
  });
});
