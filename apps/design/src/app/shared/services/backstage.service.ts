import { BACKSTAGE_SERVICE } from "@graffiti/shared/people/services.js";

import { defineService } from "./define.ts";

export default defineService({
  ...BACKSTAGE_SERVICE,
  icon: { simple: "siBackstage" },
  color: "teal",
  order: 20,
  status: { components: ["Backstage"], alerts: ["backstage"] },
  coverage: {
    activity:
      "Backstage has no history or events API. Catalog changes live only in the git history of each entity’s YAML (`backstage.io/managed-by-location`), so they’d come through GitLab.",
  },
  reads: "Teams, services, owners, on-call policies, and TechDocs",
  kept: { shortest: "long", longest: "long" },
  production: { state: "connect", note: "Access asks again every 12 hours." },
  local: { state: "works", note: "With the developer’s cloudflared token." },
});
