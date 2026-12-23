import { ShieldStarIcon } from "@phosphor-icons/react";

import { defineTool } from "../define.ts";

export default defineTool({
  name: () => "Admin",
  description: () => "Settings admins can change without a deploy, and what’s waiting for review.",
  href: "/admin",
  icon: ShieldStarIcon,
  category: "access",
  services: [],
  color: "plum",
  keywords: ["admin", "settings", "configuration", "limits", "domains", "review"],
  // Admins only: never pinned or listed for anyone, and shown to admins at the top of the
  // sidebar (`src/client/sidebar/adminTools.ts`).
  sidebar: "hidden",
  // Settings other admins changed, and jobs they held (`notifications.server.ts`).
  notifications: { adminsOnly: true },
});
