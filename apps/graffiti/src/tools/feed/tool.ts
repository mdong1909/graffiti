import { SEE_FEED } from "@graffiti/shared/constants/permissions.ts";
import { HouseIcon } from "@phosphor-icons/react";

import { defineGoToShortcut } from "../../shared/anywhere-shortcuts";
import { defineTool } from "../define";

export default defineTool({
  name: "Home",
  href: "/",
  icon: HouseIcon,
  color: "pink",
  description: "What is waiting for you, and what happened across the estate.",
  permission: SEE_FEED,
  shortcut: defineGoToShortcut({ id: "home", name: "Home", icon: HouseIcon, key: "H" }),
});
