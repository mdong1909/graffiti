import { SmileyIcon } from "@phosphor-icons/react";

import { defineTool } from "../define.ts";

export default defineTool({
  name: () => "Emoji",
  description: () => "Custom emoji your colleagues uploaded.",
  href: "/emoji",
  icon: SmileyIcon,
  category: "people",
  services: [],
  color: "pink",
  keywords: ["custom emoji", "emoticons", "reactions", "gif", "upload"],
  alpha: {
    reasons: [
      () => "Company emoji work only in Graffiti, not in Google Chat.",
      () => "Usage counts include only Graffiti.",
    ],
  },
  search: {
    services: [],
    label: () => "Emoji",
    noun: () => "Emoji",
    kind: "emoji",
  },
  notifications: {},
});
