import { defineShortcut, defineShortcutGroup } from "@graffiti/ui/shortcuts";
import { GavelIcon, PlusIcon } from "@phosphor-icons/react";

const IN_TENDERS = defineShortcutGroup({
  id: "tenders",
  label: "In Tenders",
  icon: GavelIcon,
  color: "teal",
  where: "place",
});

export const NEW_TENDER = defineShortcut({
  id: "tenders.new",
  keys: "C",
  does: "New tender",
  icon: PlusIcon,
  group: IN_TENDERS,
});
