import { UsersThreeIcon } from "@phosphor-icons/react";

import { defineTool } from "../define.ts";

export default defineTool({
  name: () => "Teams",
  description: () => "Members, leads, and what each team owns.",
  href: "/teams",
  icon: UsersThreeIcon,
  category: "people",
  services: ["backstage", "people", "pagerduty"],
  color: "violet",
  keywords: ["team", "teams", "group", "org", "organization", "backstage"],
  search: { label: () => "Teams", noun: () => "Team", services: ["backstage"] },
  order: 2,
});
