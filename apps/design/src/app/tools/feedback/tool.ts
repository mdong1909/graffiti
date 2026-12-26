import { ChatCenteredTextIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";

import { defineTool } from "../define.ts";
import { FEEDBACK } from "./copy.ts";

export default defineTool({
  name: FEEDBACK,
  description: () =>
    fbs(
      "Tell the Graffiti team what’s broken, what you’d like, and what works.",
      "Description of the Feedback tool, shown in All tools, in search, and as a tip on its name",
    ),
  href: "/feedback",
  listBeside: true,
  icon: ChatCenteredTextIcon,
  category: "knowledge",
  services: [],
  color: "orange",
  // The header's Feedback button and its shortcut open it, so it isn't pinned or listed with the tools.
  sidebar: "hidden",
  keywords: ["bug", "report", "idea", "suggestion", "question", "support", "praise"],
  alpha: {
    reasons: [
      () =>
        fbs(
          "The screenshot drawn from the page leaves out embedded apps and some images from other sites. Retake it to capture those.",
          "Why the Feedback tool is in alpha, listed when someone hovers over its Alpha badge",
        ),
      () =>
        fbs(
          "Screen recordings aren’t built in yet. Attach one you made instead.",
          "Why the Feedback tool is in alpha, listed when someone hovers over its Alpha badge",
        ),
    ],
  },
  notifications: {},
});
