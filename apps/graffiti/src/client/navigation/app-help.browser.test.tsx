import { findShortcutConflicts } from "@graffiti/shared/shortcuts/define.ts";
import { expect, it } from "vite-plus/test";

import { getTools } from "../../tools/registry";
import { listShortcuts } from "./app-help";

it("lists no two shortcuts on the same keys where both work", () => {
  const shortcuts = listShortcuts(getTools());

  expect(shortcuts.map(({ id }) => id)).toContain("issues.new");
  expect(findShortcutConflicts(shortcuts).map(({ a, b }) => `${a.id} and ${b.id}`)).toEqual([]);
});
