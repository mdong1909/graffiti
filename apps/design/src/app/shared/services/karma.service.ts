import { defineService } from "./define.ts";

export default defineService({
  id: "karma",
  name: "Karma",
  icon: { phosphor: "SirenIcon" },
  color: "orange",
  order: 50,
  description: "The dashboard for the company’s Alertmanagers, with firing alerts and silences.",
  origin: "https://karma.example.com",
  permissions: "access-only",
  reach: {
    kind: "access",
    team: "example",
    userConnect: true,
    connectPrompt: "Connect Karma to see alerts firing on services.",
    unlocks: "Firing alerts",
  },
  status: { components: ["Karma", "Alertmanager"], alerts: ["karma-service", "alertmanager"] },
  reads: "Alerts firing now",
  kept: { shortest: "short", longest: "short" },
  production: { state: "connect", note: "Access asks again every 12 hours." },
  local: { state: "works", note: "With the developer’s cloudflared token." },
});
