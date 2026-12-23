import { PulseIcon } from "@phosphor-icons/react";

import { defineTool } from "../define.ts";

export default defineTool({
  name: () => "Feed",
  description: () => "Recent activity across the company.",
  href: "/feed",
  icon: PulseIcon,
  category: "people",
  services: [],
  color: "pink",
  keywords: ["activity", "updates", "recent", "changes", "timeline"],
});
