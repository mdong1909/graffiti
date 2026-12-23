import { CubeIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";

import { defineTool } from "../define.ts";
import { SERVICES } from "./copy.ts";

export default defineTool({
  name: SERVICES,
  description: () =>
    fbs(
      "Service catalog with owners, dependencies, and API docs.",
      "Description of the Services tool, shown in All tools, in search, and as a tip on its name",
    ),
  href: "/services",
  icon: CubeIcon,
  category: "production",
  services: ["backstage", "sentry", "karma", "jira", "changelog", "pagerduty"],
  color: "indigo",
  keywords: [
    "service",
    "services",
    "catalog",
    "component",
    "api",
    "openapi",
    "system",
    "dependency",
    "dependencies",
    "backstage",
  ],
  search: {
    label: SERVICES,
    noun: () =>
      fbs(
        "Service",
        "What one result from the Services tool, a service, system, or API, is called in mixed search results",
      ),
    kind: "service",
    services: ["backstage"],
  },
  order: 3,
});
