import { defineService } from "./define.ts";

export default defineService({
  id: "mcp-portal",
  name: "MCP portal",
  icon: { phosphor: "PlugsConnectedIcon" },
  color: "violet",
  order: 140,
  description: "The company’s MCP portal, Graffiti’s way to reach Google Workspace in local dev.",
  origin: "https://portal.mcp.example.com",
  permissions: "per-user",
  reach: {
    kind: "connection",
    connectPrompt: "Connect the MCP portal to access your Google Workspace data.",
    unlocks: "Google Workspace",
    // Graffiti doesn't use the portal in production, so `MCP_PORTAL_ORIGINS` stays unset there.
    env: {
      MCP_PORTAL_ORIGINS:
        "Deployed origins the portal’s sign-in sends people back to (comma-separated). Unset in production, which doesn’t use the portal; local dev’s loopback needs nothing.",
    },
  },
  status: { components: ["MCP Portal"] },
  coverage: {
    activity:
      "Google Workspace activity (Docs edits, Calendar, Chat) is private to each person, so it can’t go on anyone else’s profile or feed.",
  },
  requires: {
    // Local dev's loopback redirect needs nothing.
    production: {
      env: [["MCP_PORTAL_ORIGINS"]],
      reason: "Graffiti doesn’t use the MCP portal in production.",
    },
  },
  reads: "Google Calendar and Google Chat, as you",
  kept: { shortest: "short", longest: "standard" },
  production: {
    state: "blocked",
    note: "Graffiti doesn’t use the MCP portal in production. Google Workspace there needs Graffiti’s own Google integration, which isn’t built yet.",
  },
  local: { state: "connect", note: "Each developer connects it." },
});
