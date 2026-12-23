import { defineService } from "./define.ts";

export default defineService({
  id: "jira",
  name: "Jira",
  icon: { simple: "siJira" },
  color: "indigo",
  order: 40,
  description: "Issues, sprints, incidents (INCIDENT), and change requests (CR).",
  origin: "https://jira.example.com",
  permissions: "per-user",
  reach: {
    kind: "access",
    team: "example",
    userConnect: true,
    connectPrompt: "Connect Jira to view your Jira work.",
    unlocks: "Your Jira work",
  },
  status: { components: ["Jira"], alerts: ["jira"] },
  reads: "Your issues and sprints, incidents, and change requests",
  kept: { shortest: "live", longest: "long" },
  production: { state: "connect", note: "Access asks again every 12 hours." },
  local: { state: "works", note: "With the developer’s cloudflared token." },
});
