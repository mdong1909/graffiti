import { describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import estates from "./estates.json";

// `.github/workflows/ci.yml` reads the file with jq, which would skip an estate whose keys are misspelt.
const ZEstateSchema = z.strictObject({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  url: z.url({ protocol: /^https$/ }).refine((url) => new URL(url).origin === url),
  environment: z.string().min(1),
  isTest: z.boolean(),
  isOnHold: z.boolean(),
});

describe("estates.json", () => {
  it("describes every estate in full", () => {
    expect(z.array(ZEstateSchema).safeParse(estates).error?.issues ?? []).toEqual([]);
  });

  it("has one test estate, which is never on hold", () => {
    expect(estates.filter(({ isTest }) => isTest).map(({ isOnHold }) => isOnHold)).toEqual([false]);
  });

  it("gives no two estates the same project, address or deploy token", () => {
    for (const key of ["slug", "url", "environment"] as const) {
      const values = estates.map((estate) => estate[key]);

      expect(values.filter((value, index) => values.indexOf(value) !== index)).toEqual([]);
    }
  });
});
