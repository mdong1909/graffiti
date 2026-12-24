import { PulseIcon } from "@phosphor-icons/react";

import { defineTool } from "../define";

export default defineTool({
  name: "Feed",
  href: "/feed",
  icon: PulseIcon,
  color: "pink",
  description: "What happened across the estate.",
  permission: "feed.view",
});
