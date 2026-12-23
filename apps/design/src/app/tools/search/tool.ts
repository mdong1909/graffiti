import { MagnifyingGlassIcon } from "@phosphor-icons/react";

import { defineTool } from "../define.ts";

export default defineTool({
  name: () => "Search",
  description: () => "Search everything in Graffiti.",
  href: "/search",
  icon: MagnifyingGlassIcon,
  category: "knowledge",
  services: [],
  color: "violet",
  keywords: ["find", "lookup", "query", "results"],
  order: 0,
});
