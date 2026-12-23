import { defineHandler } from "void";

import { requirePermission } from "../../../src/server/require-permission";

export const loader = defineHandler(async (c) => {
  await requirePermission(c, "site.manage");

  return c.redirect("/admin/site-settings");
});
