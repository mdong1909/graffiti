import { NewspaperIcon } from "@phosphor-icons/react";

import { defineTool } from "../define.ts";

export default defineTool({
  name: () => "News",
  description: () => "Company news and announcements.",
  href: "/news",
  icon: NewspaperIcon,
  category: "people",
  services: ["confluence"],
  color: "lime",
  keywords: ["announcements", "blog", "updates", "whats new", "changelog"],
});
