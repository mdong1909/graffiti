import { ListChecksIcon } from "@phosphor-icons/react";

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
});
