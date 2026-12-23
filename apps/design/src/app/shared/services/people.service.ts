import { PEOPLE_SERVICE } from "@graffiti/shared/people/services.js";

import { defineService } from "./define.ts";

export default defineService({
  ...PEOPLE_SERVICE,
  // Named for the company here, where demo mode puts its own name in.
  description: "The company’s employee directory: profiles, managers, and org charts.",
  icon: { phosphor: "UserIcon" },
  color: "blue",
  order: 10,
  status: { components: ["People"] },
  reads: "Profiles, managers, and new hires",
  kept: { shortest: "standard", longest: "standard" },
  production: { state: "connect", note: "Access asks again every 12 hours." },
  local: { state: "works", note: "With the developer’s cloudflared token." },
});
