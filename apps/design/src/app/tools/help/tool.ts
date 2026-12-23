import { QuestionIcon } from "@phosphor-icons/react";

import { defineTool } from "../define.ts";

export default defineTool({
  name: () => "Help",
  description: () => "Guides to using Graffiti.",
  href: "/help",
  icon: QuestionIcon,
  category: "knowledge",
  services: [],
  color: "orange",
  keywords: [
    "help",
    "guide",
    "how to",
    "mention",
    "reference",
    "link",
    "jira key",
    "paste",
    "keyboard",
    "shortcuts",
    "hotkeys",
  ],
  search: { label: () => "Help", noun: () => "Help topic", kind: "page", services: [] },
});
