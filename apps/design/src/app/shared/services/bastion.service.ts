import { defineService } from "./define.ts";

export default defineService({
  id: "bastion",
  name: "Bastion",
  icon: { phosphor: "CastleTurretIcon" },
  color: "grape",
  order: 220,
  description: "A web UI for coding agents that run in a sandbox on your machine.",
  origin: "https://bastion.apps.example.com",
  permissions: "per-user",
  reach: {
    kind: "access",
    team: "example",
    userConnect: true,
    quiet: true,
    connectPrompt: "Connect Bastion to see your threads’ notifications.",
    unlocks: "Your threads’ notifications in the bell and Inbox",
  },
  reads:
    "Your threads’ notifications and what waits on you, in the bell, the Inbox, and Waiting on you",
  // Graffiti's Worker calls Bastion with the token each person connects (docs/bastion-integration.md,
  // section 2), until Void can call between apps: VOID-WORKAROUND(app-to-app) in
  // `src/server/outside-apps.ts`.
  production: {
    state: "connect",
    note: "A connection lasts 12 hours, then you reconnect it in Integrations.",
  },
  local: { state: "works", note: "With the developer’s cloudflared token." },
  coverage: {
    search:
      "Left out: Bastion’s threads are private to their members, and Graffiti reads only the viewer’s inbox there.",
    activity: "Left out: a thread’s notifications reach the bell and the Inbox, not anyone’s feed.",
  },
});
