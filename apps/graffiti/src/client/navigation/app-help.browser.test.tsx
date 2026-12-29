import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { findShortcutConflicts } from "@graffiti/shared/shortcuts/define.ts";
import { expect, it } from "vite-plus/test";

import { listShortcuts } from "./app-help";

it("lists no two shortcuts on the same keys where both work", () => {
  const shortcuts = listShortcuts({ role: EstateMemberRole.AGENT, isAdmin: true });

  expect(shortcuts.map(({ id }) => id)).toContain("issues.new");
  expect(findShortcutConflicts(shortcuts).map(({ a, b }) => `${a.id} and ${b.id}`)).toEqual([]);
});

it("lists none that a contractor can't use", () => {
  const ids = listShortcuts({ role: EstateMemberRole.CONTRACTOR, isAdmin: false }).map(
    ({ id }) => id,
  );

  expect(ids).toEqual(expect.arrayContaining(["issues.new", "issues.status", "files.upload"]));
  expect(ids).not.toContain("issues.owner");
  expect(ids.filter((id) => /tender|vendor|equipment|field|map/i.test(id))).toEqual([]);
});
