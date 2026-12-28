import { describe, expect, it } from "vite-plus/test";

import { aliasesAfterRename, planTagMerge } from "./administration.ts";

describe("aliasesAfterRename", () => {
  it("keeps a starter tag's old name once, and no other tag's", () => {
    const next = { name: "Cover", aliases: ["Policies"] };
    expect(aliasesAfterRename("Insurance", next)).toEqual(["Policies", "Insurance"]);
    expect(aliasesAfterRename("Insurance", { ...next, aliases: ["insurance"] })).toEqual([
      "insurance",
    ]);
    expect(aliasesAfterRename("Insurance", { ...next, name: "INSURANCE" })).toEqual(["Policies"]);
    expect(aliasesAfterRename("Playground", next)).toEqual(["Policies"]);
  });
  it("never goes past the most aliases a tag can have", () => {
    const aliases = Array.from({ length: 12 }, (_, index) => `Alias ${index}`);
    expect(aliasesAfterRename("Insurance", { name: "Cover", aliases })).toEqual(aliases);
  });
});

describe("planTagMerge", () => {
  const source = { id: "s", name: "Payables", description: "Accounts" };
  const target = { id: "t", name: "Records", description: "Documents" };
  it("blocks changes to paused rules without making name or alias exceptions", () => {
    const paused = { ...source, rulesEnabled: false, filingRules: ["Supplier invoices"] };
    expect(planTagMerge(paused, target, []).error).toContain("Match the filing rule settings");
    expect(planTagMerge(paused, { ...target, rulesEnabled: false }, [])).toMatchObject({
      error: null,
      filingRules: ["Supplier invoices"],
    });
    for (const tag of [{ name: "Finance" }, { name: "Other", aliases: ["Finance"] }]) {
      expect(planTagMerge({ ...source, ...tag, rulesEnabled: false }, target, []).error).toBeNull();
    }
  });
  it("counts distinct aliases and rules before enforcing the merge limits", () => {
    const aliases = Array.from({ length: 11 }, (_, i) => "Alias " + i);
    const filingRules = Array.from({ length: 8 }, (_, i) => "Rule " + i);
    const full = { ...target, aliases, filingRules };
    expect(
      planTagMerge({ ...source, aliases: ["ALIAS 1"], filingRules: ["Rule 1"] }, full, []).error,
    ).toBeNull();
    expect(planTagMerge({ ...source, aliases: ["Extra"] }, full, []).error).toContain("12");
    expect(planTagMerge({ ...source, filingRules: ["Extra"] }, full, []).error).toContain("eight");
  });
});
