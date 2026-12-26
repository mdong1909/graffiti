import { defineShortcut, defineShortcutGroup } from "@graffiti/ui/shortcuts";
import { PlusIcon, StorefrontIcon } from "@phosphor-icons/react";

const IN_VENDORS = defineShortcutGroup({
  id: "vendors",
  label: "In Vendors",
  icon: StorefrontIcon,
  color: "grape",
  where: "place",
});

export const ADD_VENDOR = defineShortcut({
  id: "vendors.add",
  keys: "C",
  does: "Add vendor",
  icon: PlusIcon,
  group: IN_VENDORS,
});
