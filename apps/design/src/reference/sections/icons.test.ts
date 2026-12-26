import { describe, expect, it } from "vite-plus/test";

import { GROUP_ICONS, SECTION_ICONS } from "./icons";
import { SECTION_GROUPS } from "./list";

// Lint ignores this folder, so `vp check` leaves out its type errors, and the sidebar draws every icon on every
// page: one left out fails all of `/ui`.
describe("SECTION_GROUPS", () => {
  it("has an icon for every group", () => {
    const missing = SECTION_GROUPS.filter(({ group }) => !GROUP_ICONS[group]);

    expect(missing.map(({ group }) => group)).toEqual([]);
  });

  it("has an icon for every section", () => {
    const missing = SECTION_GROUPS.flatMap(({ items }) => items.map(({ id }) => id)).filter(
      (id) => !SECTION_ICONS[id],
    );

    expect(missing).toEqual([]);
  });
});
