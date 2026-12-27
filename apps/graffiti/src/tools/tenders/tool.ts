import { GavelIcon } from "@phosphor-icons/react";

import { defineGoToShortcut } from "../../shared/anywhere-shortcuts";
import { defineTool } from "../define";
import { TENDERS_PATH } from "./paths";
import { NEW_TENDER } from "./shortcuts";

export default defineTool({
  name: "Tenders",
  href: TENDERS_PATH,
  icon: GavelIcon,
  color: "teal",
  description: "Sealed bids from vendors.",
  permission: "tenders.view",
  alpha: true,
  shortcut: defineGoToShortcut({ id: "tenders", name: "Tenders", icon: GavelIcon, key: "T" }),
  pageShortcuts: [NEW_TENDER],
});
