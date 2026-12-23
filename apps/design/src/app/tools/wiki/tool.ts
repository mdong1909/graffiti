import { BookOpenTextIcon } from "@phosphor-icons/react";

import { defineTool } from "../define.ts";

export default defineTool({
  name: () => "Wiki",
  description: () => "Search and read internal documentation.",
  href: "/wiki",
  icon: BookOpenTextIcon,
  category: "knowledge",
  services: ["confluence", "backstage"],
  color: "cyan",
  keywords: [
    "docs",
    "documentation",
    "techdocs",
    "runbook",
    "runbooks",
    "wiki",
    "confluence",
    "pages",
    "how to",
  ],
  search: {
    label: () => "Wiki",
    noun: () => "Wiki page",
    kind: "page",
    services: ["confluence", "backstage"],
    filters: ["confluence-space", "techdocs-site", "service"],
  },
  order: 4,
});
