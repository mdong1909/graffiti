import { RocketLaunchIcon } from "@phosphor-icons/react";

import { defineTool } from "../define.ts";

export default defineTool({
  name: () => "Changes",
  description: () => "What changed in production across the company.",
  href: "/changes",
  icon: RocketLaunchIcon,
  category: "production",
  services: ["changelog", "releaseManager", "people"],
  color: "orange",
  keywords: [
    "change",
    "changes",
    "what changed",
    "deploy",
    "deploys",
    "deployment",
    "release",
    "releases",
    "release manager",
    "rollout",
    "changelog",
    "version",
    "ship",
  ],
  search: {
    label: () => "Changes",
    noun: () => "Change",
    kind: "change",
    services: ["changelog", "people"],
    filters: ["service"],
  },
});
