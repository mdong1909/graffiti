import { DOCUMENTS_PAGE_SHORTCUT } from "@graffiti/shared/constants/keyboard-shortcuts.ts";
import { SignatureIcon } from "@phosphor-icons/react";

import { defineTool } from "../define";
import { ESIGNATURE_PATH } from "./paths";

export default defineTool({
  name: "eSignature",
  href: ESIGNATURE_PATH,
  icon: SignatureIcon,
  color: "violet",
  description: "Contracts to send and sign.",
  permission: "esignature.view",
  shortcut: DOCUMENTS_PAGE_SHORTCUT,
  links: [
    {
      label: "All contracts",
      href: `${ESIGNATURE_PATH}?status=ALL`,
    },
    {
      label: "Draft contracts",
      href: `${ESIGNATURE_PATH}?status=DRAFT`,
    },
    {
      label: "Completed contracts",
      href: `${ESIGNATURE_PATH}?status=COMPLETED`,
    },
    {
      label: "Pending contracts",
      href: `${ESIGNATURE_PATH}?status=PENDING`,
    },
    {
      label: "Inbox contracts",
      href: `${ESIGNATURE_PATH}?status=INBOX`,
    },
  ],
});
