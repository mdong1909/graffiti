import { FingerprintIcon } from "@phosphor-icons/react";

import { defineTool } from "../define.ts";

export default defineTool({
  name: () => "Audit log",
  description: () =>
    "Every event in Graffiti, with who it affected and what was stored. Admins only.",
  href: "/audit",
  icon: FingerprintIcon,
  category: "access",
  services: [],
  color: "lime",
  keywords: ["events", "history", "admin", "moderation"],
  // Admins only: never pinned or listed for anyone, and shown to admins at the top of the
  // sidebar (`src/client/sidebar/adminTools.ts`).
  sidebar: "hidden",
});
