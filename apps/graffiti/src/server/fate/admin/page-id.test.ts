import { describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { createPageId } from "./page-id";

const usersPageId = createPageId(
  z.object({
    query: z.string().max(10).optional().catch(undefined),
    page: z.number().int().min(1).catch(1),
  }),
);

describe("createPageId", () => {
  it("gives the same filters the same id, whatever order they came in", () => {
    expect(
      usersPageId.fromArgs({
        page: 2,
        query: "a",
      }),
    ).toBe(
      usersPageId.fromArgs({
        query: "a",
        page: 2,
      }),
    );
  });

  it("reads back the filters an id was made from", () => {
    const id = usersPageId.fromArgs({
      query: "a",
      page: 2,
    });

    expect(id && usersPageId.parse(id)).toEqual({
      query: "a",
      page: 2,
    });
  });

  it("falls back to the defaults for bad filters", () => {
    expect(
      usersPageId.fromArgs({
        query: "far too long a query",
        page: -1,
      }),
    ).toBe('{"page":1}');
  });

  it("refuses an id that is not JSON", () => {
    expect(usersPageId.parse("not json")).toBeNull();
  });
});
