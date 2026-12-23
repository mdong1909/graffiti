import { TrayIcon } from "@phosphor-icons/react";

import { defineTool } from "../define.ts";

export default defineTool({
  name: () => "Inbox",
  description: () => "All your notifications in one place.",
  href: "/inbox",
  icon: TrayIcon,
  category: "work",
  services: [],
  color: "orange",
  keywords: [
    "notifications",
    "alerts",
    "mentions",
    "replies",
    "reviews",
    "assigned",
    "unread",
    "bell",
  ],
});
