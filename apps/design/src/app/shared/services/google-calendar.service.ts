import { defineService } from "./define.ts";

export default defineService({
  id: "google-calendar",
  name: "Google Calendar",
  icon: { simple: "siGooglecalendar" },
  color: "blue",
  order: 150,
  description: "People’s free and busy times, for availability on profiles and team time zones.",
  origin: "https://calendar.google.com",
  permissions: "per-user",
  reach: { kind: "via", service: "mcp-portal" },
  coverage: {
    search: "Calendar events are private to each person, and nothing searches them yet.",
    activity:
      "Calendar events are private to each person, so they can’t go on anyone else’s profile or feed.",
  },
  reads: "When people are free or busy",
  kept: { shortest: "standard", longest: "standard" },
  production: {
    state: "blocked",
    note: "Graffiti’s own Google integration isn’t built yet, and production doesn’t use the MCP portal.",
  },
  local: { state: "connect", note: "Through the MCP portal." },
});
