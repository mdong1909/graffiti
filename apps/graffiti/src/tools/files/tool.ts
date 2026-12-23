import { FolderIcon } from "@phosphor-icons/react";

import { defineTool } from "../define";

export default defineTool({
  name: "Files",
  href: "/files",
  icon: FolderIcon,
  color: "orange",
  description: "The estate’s files and contracts.",
  permission: "files.view",
});
