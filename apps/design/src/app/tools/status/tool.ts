import { HeartbeatIcon } from "@phosphor-icons/react";

import { defineTool } from "../define.ts";

export default defineTool({
  name: () => "Status",
  description: () => "Whether Graffiti and the services it calls are working.",
  href: "/status",
  icon: HeartbeatIcon,
  category: "production",
  services: [],
  color: "cyan",
  keywords: ["incidents", "outages", "uptime", "health", "down", "degraded"],
});
