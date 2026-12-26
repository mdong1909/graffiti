import { defineShortcut, defineShortcutGroup } from "@graffiti/shared/shortcuts/define.ts";
import { FolderIcon, UploadSimpleIcon } from "@phosphor-icons/react";

const IN_FILES = defineShortcutGroup({
  id: "files",
  label: "In Files",
  icon: FolderIcon,
  color: "orange",
  where: "place",
});

export const UPLOAD_FILES = defineShortcut({
  id: "files.upload",
  keys: "C",
  does: "Upload files",
  icon: UploadSimpleIcon,
  group: IN_FILES,
});

/** The Files page's shortcuts, for the app's own list of shortcuts. */
export const FILE_SHORTCUTS = [UPLOAD_FILES];
