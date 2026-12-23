import { KeyIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";

import { ORIGINS } from "../../shared/origins.ts";
import { defineTool } from "../define.ts";
import { PERMISSIONS } from "./copy.ts";

/** A front end for Opal. Its API and the plan for building this are in `docs/opal.md`. */
export default defineTool({
  name: PERMISSIONS,
  description: () =>
    fbs(
      "Request and approve access through Opal.",
      "Description of the Permissions tool, shown in All tools, in search, and as a tip on its name",
    ),
  href: "/permissions",
  icon: KeyIcon,
  category: "access",
  services: ["opal"],
  color: "lime",
  keywords: ["access", "request access", "approvals", "opal", "iga", "groups", "grouper"],
  comingSoon: {
    pitch: () =>
      fbs(
        "View your current access, request new permissions, and approve pending requests.",
        "What the Permissions tool will do once it's built, on its Coming soon page",
      ),
    link: {
      url: ORIGINS.opal,
      label: () =>
        fbs(
          "Open Opal",
          "Link on the Permissions tool's Coming soon page to Opal, where access is requested today",
        ),
    },
  },
});
