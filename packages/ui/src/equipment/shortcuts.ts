import { defineShortcut, defineShortcutGroup } from "@graffiti/shared/shortcuts/define.ts";
import { PlusIcon, ToolboxIcon } from "@phosphor-icons/react";

const IN_EQUIPMENT = defineShortcutGroup({
  id: "equipment",
  label: "In Equipment",
  icon: ToolboxIcon,
  color: "green",
  where: "place",
});

export const ADD_EQUIPMENT = defineShortcut({
  id: "equipment.add",
  keys: "C",
  does: "Add equipment",
  icon: PlusIcon,
  group: IN_EQUIPMENT,
});

/** The Equipment page's shortcuts, for the app's own list of shortcuts. */
export const EQUIPMENT_SHORTCUTS = [ADD_EQUIPMENT];
