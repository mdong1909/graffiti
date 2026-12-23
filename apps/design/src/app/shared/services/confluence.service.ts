import { defineService } from "./define.ts";

export default defineService({
  id: "confluence",
  name: "Confluence",
  icon: { simple: "siConfluence" },
  color: "blue",
  order: 30,
  description: "The wiki: pages, blog posts, comments, and attachments.",
  origin: "https://wiki.example.com",
  permissions: "per-user",
  reach: {
    kind: "access",
    team: "example",
    userConnect: true,
    connectPrompt: "Connect Confluence to search and read wiki pages.",
    unlocks: "Wiki pages",
  },
  status: { components: ["Confluence", "Wiki"], alerts: ["confluence"] },
  reads: "Wiki pages, blog posts, comments, and attachments you can open",
  kept: { shortest: "standard", longest: "day" },
  production: { state: "connect", note: "Access asks again every 12 hours." },
  local: { state: "works", note: "With the developer’s cloudflared token." },
});
