import { FILE_SHORTCUTS } from "@graffiti/ui/files/shortcuts";
import { FIELD_EDITOR_SHORTCUTS } from "@graffiti/ui/signing/shortcuts";
import { FolderIcon } from "@phosphor-icons/react";

import { defineGoToShortcut } from "../../shared/anywhere-shortcuts";
import { defineTool } from "../define";
import { FILES_PATH } from "./paths";

export default defineTool({
  name: "Files",
  href: FILES_PATH,
  icon: FolderIcon,
  color: "orange",
  description: "The estate’s files and contracts.",
  permission: "files.view",
  shortcut: defineGoToShortcut({ id: "files", name: "Files", icon: FolderIcon, key: "F" }),
  pageShortcuts: [...FILE_SHORTCUTS, ...FIELD_EDITOR_SHORTCUTS],
});
