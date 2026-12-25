import { DOCUMENTS_PAGE_SHORTCUT } from "@graffiti/shared/constants/keyboard-shortcuts.ts";
import { FolderIcon } from "@phosphor-icons/react";

import { defineTool } from "../define";
import { FILES_PATH } from "./paths";

export default defineTool({
  name: "Files",
  href: FILES_PATH,
  pagesUnder: "/files",
  icon: FolderIcon,
  color: "orange",
  description: "The estate’s files and contracts.",
  permission: "files.view",
  shortcut: DOCUMENTS_PAGE_SHORTCUT,
});
