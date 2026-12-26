import { ISSUE_SHORTCUTS } from "@graffiti/ui/issues/shortcuts";
import { ListChecksIcon } from "@phosphor-icons/react";

import { defineGoToShortcut } from "../../shared/anywhere-shortcuts";
import { defineTool } from "../define";
import { ISSUES_PATH } from "./paths";

export default defineTool({
  name: "Issues",
  href: ISSUES_PATH,
  icon: ListChecksIcon,
  color: "indigo",
  description: "What needs following up, and who has it.",
  permission: "issues.view",
  alpha: true,
  shortcut: defineGoToShortcut({ id: "issues", name: "Issues", icon: ListChecksIcon, key: "I" }),
  pageShortcuts: ISSUE_SHORTCUTS,
});
