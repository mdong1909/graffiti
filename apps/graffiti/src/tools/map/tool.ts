import { MapTrifoldIcon } from "@phosphor-icons/react";

import { defineTool } from "../define";
import { MAP_PATH } from "./paths";

export default defineTool({
  name: "Map",
  href: MAP_PATH,
  icon: MapTrifoldIcon,
  color: "green",
  description: "The estate’s plan, with notes and cameras.",
  permission: "map.view",
  needs: "map",
});
