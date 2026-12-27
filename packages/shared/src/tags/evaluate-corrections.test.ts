import { describe, expect, it } from "vite-plus/test";

import { evaluateCorrections } from "./evaluate-corrections.ts";

describe("evaluateCorrections", () => {
  it("excludes the held-out file and abstains on an unrelated example", () => {
    const example = { categoryId: "A", status: "APPLIED", example: "service contract" };
    expect(
      evaluateCorrections([
        { ...example, fileId: "one" },
        { ...example, fileId: "one" },
      ]),
    ).toEqual({ reviewed: 2, compared: 0, agreed: 0 });
    expect(
      evaluateCorrections([
        { ...example, fileId: "one" },
        { ...example, fileId: "two" },
        { ...example, fileId: "three", example: "unrelated" },
      ]),
    ).toEqual({ reviewed: 3, compared: 2, agreed: 2 });
  });
});
