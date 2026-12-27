import { describe, expect, it } from "vite-plus/test";

import { planTagMerge } from "./administration.ts";

describe("planTagMerge", () => {
  it("preserves the monthly invoice default even when Finance is an alias", () => {
    const target = { id: "a", name: "Accounts", description: "Money", rulesEnabled: true };
    const source = { id: "b", name: "Finance", description: "Payments", rulesEnabled: false };
    const renamed = { ...source, name: "Budget", aliases: ["Finance"] };
    for (const tag of [source, renamed]) {
      expect(planTagMerge(tag, target, [tag, target]).error).toContain(
        "Match the filing rule settings",
      );
      const paused = { ...target, rulesEnabled: false };
      expect(planTagMerge(tag, paused, [tag, paused]).error).toBeNull();
    }
  });
});
