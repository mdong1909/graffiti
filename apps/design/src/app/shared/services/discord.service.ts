import { defineService } from "./define.ts";

export default defineService({
  id: "discord",
  name: "Discord",
  icon: { phosphor: "DiscordLogoIcon" },
  color: "blue",
  order: 130,
  description: "People’s Discord usernames, shown on their profiles.",
  origin: "https://discord.com",
  permissions: "per-user",
  reach: {
    kind: "connection",
    connectPrompt: "Connect Discord to show your Discord username on your profile.",
    unlocks: "Your Discord username on your profile",
    env: {
      DISCORD_CLIENT_ID:
        "A Discord application’s OAuth2 client. Its redirects must list /api/connect/discord/callback.",
      DISCORD_CLIENT_SECRET: "The same client’s secret.",
    },
  },
  coverage: {
    search: "Discord gives Graffiti only a username, so there’s nothing to search.",
    activity: "Discord gives Graffiti only a username.",
  },
  requires: {
    production: {
      env: [["DISCORD_CLIENT_ID", "DISCORD_CLIENT_SECRET"]],
      reason: "Needs a Discord application registered for Graffiti.",
    },
    local: {
      env: [["DISCORD_CLIENT_ID", "DISCORD_CLIENT_SECRET"]],
      reason: "Needs a Discord application registered for Graffiti.",
    },
  },
  reads: "Your Discord username, when you connect",
  production: { state: "connect" },
  local: { state: "connect" },
});
