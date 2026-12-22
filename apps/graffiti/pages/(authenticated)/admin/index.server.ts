import { defineHandler } from "void";

import { requireAdmin } from "../../../src/server/require-admin";

export const loader = defineHandler((c) => {
  requireAdmin(c);

  return c.redirect("/admin/stats");
});
