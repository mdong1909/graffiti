import { StorefrontIcon } from "@phosphor-icons/react";

import { defineGoToShortcut } from "../../shared/anywhere-shortcuts";
import { defineTool } from "../define";
import { VENDORS_PATH } from "./paths";
import { ADD_VENDOR } from "./shortcuts";

export default defineTool({
  name: "Vendors",
  href: VENDORS_PATH,
  icon: StorefrontIcon,
  color: "grape",
  description: "The companies the estate deals with, and what each has done.",
  permission: "vendors.view",
  alpha: true,
  shortcut: defineGoToShortcut({ id: "vendors", name: "Vendors", icon: StorefrontIcon, key: "V" }),
  pageShortcuts: [ADD_VENDOR],
});
