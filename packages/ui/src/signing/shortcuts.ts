import { defineShortcut, defineShortcutGroup } from "@graffiti/shared/shortcuts/define.ts";
import { ArrowUUpLeftIcon, ArrowUUpRightIcon, SignatureIcon } from "@phosphor-icons/react";

const IN_FIELD_EDITOR = defineShortcutGroup({
  id: "field-editor",
  label: "When placing fields",
  icon: SignatureIcon,
  color: "orange",
  where: "place",
});

export const UNDO = defineShortcut({
  id: "field-editor.undo",
  keys: "mod+Z",
  does: "Undo",
  icon: ArrowUUpLeftIcon,
  group: IN_FIELD_EDITOR,
});

export const REDO = defineShortcut({
  id: "field-editor.redo",
  keys: ["mod+Y", "mod+shift+Z"],
  does: "Redo",
  icon: ArrowUUpRightIcon,
  group: IN_FIELD_EDITOR,
});

/** The field editor's shortcuts, for the app's own list of shortcuts. */
export const FIELD_EDITOR_SHORTCUTS = [UNDO, REDO];
