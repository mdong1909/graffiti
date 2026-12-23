import { defineService } from "./define.ts";

export default defineService({
  id: "thanos",
  name: "Thanos",
  icon: { phosphor: "ChartLineUpIcon" },
  color: "teal",
  order: 55,
  description: "The company’s long-term Prometheus metrics.",
  origin: "https://metrics.example.com",
  permissions: "access-only",
  reach: {
    kind: "access",
    team: "example",
    userConnect: true,
    connectPrompt: "Connect Thanos to see when alerts fired over the last day.",
    unlocks: "Alert history",
  },
  status: { components: ["Thanos", "Prometheus"] },
  coverage: {
    search:
      "Metrics aren’t something people search for by name; Alerts searches alert rules through Karma.",
    activity: "Metrics change every few seconds, so they belong on charts, not in the feed.",
  },
  reads: "How often each alert fired recently",
  kept: { shortest: "standard", longest: "standard" },
  production: { state: "connect", note: "Access asks again every 12 hours." },
  local: { state: "works", note: "With the developer’s cloudflared token." },
});
