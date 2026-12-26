import { describe, expect, it } from "vite-plus/test";

import { keepLatest } from "./keep-latest.ts";

/** Asks for each key in turn, and says which had to be made. */
const askFor = (keys: ReadonlyArray<string>, { limit }: { limit: number }) => {
  const getOrMake = keepLatest<{ key: string }>(limit);
  const made: Array<string> = [];

  const got = keys.map(
    (key) =>
      getOrMake(key, () => {
        made.push(key);

        return { key };
      }).key,
  );

  return { got, made };
};

describe("keepLatest", () => {
  it("makes each value once", () => {
    expect(askFor(["a", "b", "a", "b"], { limit: 2 })).toEqual({
      got: ["a", "b", "a", "b"],
      made: ["a", "b"],
    });
  });

  it("lets go of the oldest one past its limit, and makes it again when it's asked for", () => {
    expect(askFor(["a", "b", "c", "c", "b", "a"], { limit: 2 })).toEqual({
      got: ["a", "b", "c", "c", "b", "a"],
      made: ["a", "b", "c", "a"],
    });
  });
});
