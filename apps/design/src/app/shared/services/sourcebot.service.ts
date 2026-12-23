import { defineService } from "./define.ts";

export default defineService({
  id: "sourcebot",
  name: "Sourcebot",
  icon: { phosphor: "FileCodeIcon" },
  color: "red",
  order: 80,
  description: "Code search across every GitLab and GitHub repository’s default branch.",
  origin: "https://sourcebot.example.com",
  permissions: "per-user",
  reach: {
    kind: "access",
    team: "example",
    userConnect: true,
    connectPrompt: "Connect Sourcebot to search code across every repository.",
    unlocks: "Code search",
  },
  requires: {
    production: {
      env: [["SOURCEBOT_ACCESS_CLIENT_ID", "SOURCEBOT_ACCESS_CLIENT_SECRET"]],
      reason:
        "Needs an Access service token. Access doesn’t let people connect Sourcebot from Graffiti in production.",
    },
  },
  status: { components: ["Sourcebot"], alerts: ["sourcebot"] },
  coverage: {
    activity: "Code search has no events. Commits and merge requests come from GitLab and GitHub.",
  },
  reads: "Code search results",
  kept: { shortest: "short", longest: "short" },
  production: {
    state: "blocked",
    note: "Access doesn’t let people connect it from Graffiti, so it waits on a service token.",
  },
  local: { state: "works", note: "With the developer’s cloudflared token." },
});
