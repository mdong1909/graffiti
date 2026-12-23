import { defineService } from "./define.ts";

export default defineService({
  id: "sentry",
  name: "Sentry",
  icon: { simple: "siSentry" },
  color: "plum",
  order: 70,
  description: "Application errors in each Sentry project.",
  origin: "https://sentry.example.com",
  permissions: "per-user",
  reach: {
    kind: "access",
    team: "example",
    userConnect: true,
    appSignIn: true,
    connectPrompt: "Connect Sentry to see errors in your services.",
    unlocks: "Application errors",
  },
  status: { components: ["Sentry"] },
  coverage: {
    search:
      "Possible once Graffiti can read issues for everyone. Read as each person, a search over issue titles finds nothing for anyone without a Sentry account, so it waits on the org auth token.",
    activity:
      "Left out on purpose: errors fire in bursts and would drown the feed. They show on service pages and in the Errors in your services panel.",
  },
  reads: "Errors in each service’s Sentry projects",
  kept: { shortest: "short", longest: "short" },
  production: {
    state: "connect",
    note: "Read as each person, so only people with a Sentry account see issues.",
  },
  local: { state: "connect", note: "The developer needs a Sentry account too." },
  personMust: "Sign in to sentry.example.com once, which creates your Sentry account.",
});
