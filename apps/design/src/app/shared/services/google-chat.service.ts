import { defineService } from "./define.ts";

export default defineService({
  id: "google-chat",
  name: "Google Chat",
  icon: { simple: "siGooglechat" },
  color: "green",
  order: 160,
  description:
    "Spaces and direct messages, for the Chat tool, its search, and Message on profiles and hover cards.",
  origin: "https://chat.google.com",
  permissions: "per-user",
  reach: { kind: "via", service: "mcp-portal" },
  coverage: {
    activity:
      "Chat messages are private to the people in a conversation, so they can’t go on anyone else’s profile or feed.",
  },
  reads: "Your spaces and direct messages, and which direct message you have with someone",
  kept: { shortest: "short", longest: "standard" },
  production: {
    state: "blocked",
    note: "Graffiti’s own Google integration isn’t built yet, and production doesn’t use the MCP portal. Message waits on it too, since no Google Chat link opens a direct message from an email address.",
  },
  local: { state: "connect", note: "Through the MCP portal." },
});
