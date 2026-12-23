import { defineService } from "./define.ts";

export default defineService({
  id: "releaseManager",
  name: "Release Manager",
  icon: { phosphor: "RocketLaunchIcon" },
  color: "grape",
  order: 90,
  description: "Staged rollouts of every service release.",
  origin: "https://release-manager.example.com",
  permissions: "access-only",
  reach: {
    kind: "access",
    team: "example",
    userConnect: true,
    connectPrompt: "Connect Release Manager to see which services each team deploys.",
    unlocks: "Services’ releases",
  },
  status: { components: ["Release Manager"] },
  coverage: {
    search:
      "Release services are searched through Changelog (the Changes tool), which carries Release Manager’s releases.",
    activity:
      "Its releases reach the feed through Changelog’s Deploys source. Release Manager only maps a team’s service groups to services for it.",
  },
  reads: "Each service’s releases",
  kept: { shortest: "day", longest: "day" },
  production: { state: "connect", note: "Access asks again every 12 hours." },
  local: { state: "works", note: "With the developer’s cloudflared token." },
});
