import { PlugsConnectedIcon } from "@phosphor-icons/react";

import { defineTool } from "../define.ts";

export default defineTool({
  name: () => "Integrations",
  description: () =>
    "The services Graffiti reads, what each one needs from you, and what it powers.",
  href: "/integrations",
  icon: PlugsConnectedIcon,
  category: "access",
  services: [],
  color: "indigo",
  keywords: ["connections", "connect", "accounts", "services", "sign in", "disconnect"],
  search: {
    label: () => "Integrations",
    services: [],
    noun: () => "Integration",
    kind: "integration",
  },
});
