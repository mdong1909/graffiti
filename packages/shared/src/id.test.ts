import { describe, expect, it } from "vite-plus/test";

import { generateDatabaseId, isGeneratedDatabaseId } from "./id.ts";

describe("isGeneratedDatabaseId", () => {
  it("accepts an id generateDatabaseId made with the same prefix", () => {
    expect(isGeneratedDatabaseId("field", generateDatabaseId("field"))).toBe(true);
  });

  it("refuses another prefix, a wrong length and characters outside the alphabet", () => {
    expect(isGeneratedDatabaseId("field", generateDatabaseId("envelope"))).toBe(false);
    expect(isGeneratedDatabaseId("field", "field_abcdefhiklmnors")).toBe(false);
    expect(isGeneratedDatabaseId("field", "field_abcdefhiklmnorsg")).toBe(false);
    expect(isGeneratedDatabaseId("field", "field_ABCDEFHIKLMNORST")).toBe(false);
    expect(isGeneratedDatabaseId("field", "12")).toBe(false);
  });
});
