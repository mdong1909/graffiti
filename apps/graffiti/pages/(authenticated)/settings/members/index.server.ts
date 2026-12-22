import { defineHandler, defineHead } from "void";

import { requirePermission } from "../../../../src/server/require-permission";

export const loader = defineHandler(async (c) => {
  await requirePermission(c, "estate.manage");

  return {};
});

export const head = defineHead(() => ({
  title: "Team Members",
}));
