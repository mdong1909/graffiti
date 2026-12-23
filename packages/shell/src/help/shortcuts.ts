import { defineShortcut, defineShortcutGroup } from "@graffiti/ui/shortcuts";
import { QuestionIcon } from "@phosphor-icons/react";

import { GO_TO_ANYTHING } from "../search/SearchDialog.tsx";

/** Opens Help at its keyboard shortcuts, or closes it there (`HelpPanel` binds it). */
export const OPEN_HELP = defineShortcut({
  id: "help",
  keys: "?",
  does: "Keyboard shortcuts",
  label: "Help",
  icon: QuestionIcon,
  group: GO_TO_ANYTHING.group,
});

const IN_HELP = defineShortcutGroup({
  id: "help",
  label: "In Help",
  icon: QuestionIcon,
  color: "orange",
  where: "place",
});

/** Closes Help. Left out of an app's list, like a dialog's own Esc: the list is drawn inside Help. */
export const CLOSE_HELP = defineShortcut({
  id: "help.close",
  keys: "Esc",
  does: "Close Help",
  group: IN_HELP,
});
