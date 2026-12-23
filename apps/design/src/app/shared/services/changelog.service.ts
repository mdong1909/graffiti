import { defineService } from "./define.ts";

export default defineService({
  id: "changelog",
  name: "Changelog",
  icon: { phosphor: "ClockCounterClockwiseIcon" },
  color: "grape",
  order: 100,
  description: "The timeline of production changes.",
  origin: "https://changelog.example.com",
  permissions: "access-only",
  reach: {
    kind: "access",
    team: "example",
    userConnect: true,
    connectPrompt: "Connect Changelog to see deploys and other production changes.",
    unlocks: "Deploys and production changes",
  },
  requires: {
    production: {
      env: [["CHANGELOG_ACCESS_CLIENT_ID", "CHANGELOG_ACCESS_CLIENT_SECRET"]],
      reason:
        "Needs an Access service token. Access doesn’t let people connect Changelog from Graffiti in production.",
    },
  },
  status: { components: ["Changelog"] },
  reads: "Deploys and other production changes",
  kept: { shortest: "short", longest: "short" },
  production: {
    state: "blocked",
    note: "Access doesn’t let people connect it from Graffiti, so it waits on a service token.",
  },
  local: { state: "works", note: "With the developer’s cloudflared token." },
});
