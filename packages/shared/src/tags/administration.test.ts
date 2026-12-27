import { describe, expect, it } from "vite-plus/test";

import { planTagMerge } from "./administration.ts";

describe("planTagMerge", () => {
  const source = { id: "s", name: "Payables", description: "Accounts" };
  const target = { id: "t", name: "Records", description: "Documents" };
  it("preserves the configured monthly destination and its pause state independently of the name", () => {
    const paused = { ...source, monthlyInvoiceDefault: true, rulesEnabled: false };
    expect(planTagMerge(paused, target, []).error).toContain("Match the filing rule settings");
    expect(planTagMerge(paused, { ...target, rulesEnabled: false }, [])).toMatchObject({
      error: null,
      monthlyInvoiceDefault: true,
    });
    expect(planTagMerge({ ...source, name: "Finance" }, target, []).monthlyInvoiceDefault).toBe(
      false,
    );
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
