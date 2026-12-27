import { describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { argsRecordId, parseArgsRecordId } from "./args-record-id";

const ZFiltersSchema = z.object({
  estateId: z.number().int(),
  query: z.string().optional(),
  page: z.number().int().min(1).default(1),
  roles: z
    .array(z.string())
    .optional()
    .transform((roles) => (roles && roles.length > 0 ? [...new Set(roles)].sort() : undefined)),
});

describe("argsRecordId", () => {
  it("gives the same id for the same arguments in any order, with defaults filled in", () => {
    expect(argsRecordId(ZFiltersSchema, { page: 1, estateId: 4, roles: ["b", "a", "b"] })).toBe(
      argsRecordId(ZFiltersSchema, { roles: ["a", "b"], estateId: 4 }),
    );
  });

  it("answers null for arguments the schema refuses", () => {
    expect(argsRecordId(ZFiltersSchema, { estateId: "four" })).toBeNull();
  });
});

describe("parseArgsRecordId", () => {
  it("reads back the arguments an id was made from", () => {
    const id = argsRecordId(ZFiltersSchema, { estateId: 4, query: "acme", roles: ["b", "a"] });

    expect(parseArgsRecordId(ZFiltersSchema, id ?? "")).toEqual({
      estateId: 4,
      query: "acme",
      page: 1,
      roles: ["a", "b"],
    });
  });

  it("answers null for an id that is not JSON or not valid arguments", () => {
    expect(parseArgsRecordId(ZFiltersSchema, "not json")).toBeNull();
    expect(parseArgsRecordId(ZFiltersSchema, JSON.stringify({ estateId: 4, page: 0 }))).toBeNull();
  });
});
