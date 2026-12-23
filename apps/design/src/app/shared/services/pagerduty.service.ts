import { defineService } from "./define.ts";

export default defineService({
  id: "pagerduty",
  name: "PagerDuty",
  icon: { simple: "siPagerduty" },
  color: "green",
  order: 210,
  description:
    "On-call schedules and incidents. Graffiti reads who’s on call through Backstage’s proxy today.",
  permissions: "per-user",
  // Only who's on call, through Backstage's proxy.
  reach: { kind: "via", service: "backstage" },
  coverage: {
    search: "Only who’s on call is read, through Backstage’s proxy, which has nothing to search.",
    activity: "Only who’s on call is read; incidents and shifts would need an API key.",
  },
  reads: "Who’s on call for each service",
  kept: { shortest: "standard", longest: "long" },
  production: { state: "blocked" },
  local: { state: "blocked" },
});
