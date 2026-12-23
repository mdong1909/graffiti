import { GRAFFITI_VOID_APP } from "@graffiti/shared/connect/voidApps.js";
import { defineApp } from "@graffiti/shell/index.ts";

import { BANNER_LINKS } from "../shared/banner.ts";

/** What Graffiti tells `@graffiti/shell/index.ts` about itself. */
export const app = defineApp({
  id: GRAFFITI_VOID_APP.id,
  name: GRAFFITI_VOID_APP.name,
  contact: "the Graffiti team",
  banner: BANNER_LINKS,
});
