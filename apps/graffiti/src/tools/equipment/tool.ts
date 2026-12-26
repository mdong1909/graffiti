import { EQUIPMENT_SHORTCUTS } from "@graffiti/ui/equipment/shortcuts";
import { ToolboxIcon } from "@phosphor-icons/react";

import { defineGoToShortcut } from "../../shared/anywhere-shortcuts";
import { defineTool } from "../define";
import { EQUIPMENT_PATH } from "./paths";

export default defineTool({
  name: "Equipment",
  href: EQUIPMENT_PATH,
  icon: ToolboxIcon,
  color: "green",
  description: "Everything the estate looks after, with its files.",
  permission: "equipment.view",
  alpha: true,
  shortcut: defineGoToShortcut({ id: "equipment", name: "Equipment", icon: ToolboxIcon, key: "E" }),
  pageShortcuts: EQUIPMENT_SHORTCUTS,
});
