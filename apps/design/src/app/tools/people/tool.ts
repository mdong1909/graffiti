import { UserIcon } from "@phosphor-icons/react";

import { defineTool } from "../define.ts";

export default defineTool({
  name: () => "People",
  description: () => "Employee profiles, reporting lines, and local times.",
  href: "/people",
  icon: UserIcon,
  category: "people",
  services: ["people", "backstage", "google-calendar"],
  color: "blue",
  keywords: ["user", "users", "profile", "person", "people", "directory"],
  search: { label: () => "People", noun: () => "Person", services: ["people"] },
  order: 1,
  // Wall posts and what happens to them (`notifications.server.ts`).
  notifications: {},
});
