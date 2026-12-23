// @ts-nocheck -- it reads records, and there is no server to type them yet

import { simpleIcon } from "@graffiti/ui/simpleIcon";
import { siGooglechat } from "simple-icons";
import { routeUrl } from "void/routes";

import { defineTool } from "../define.ts";

export default defineTool({
  name: () => "Chat",
  description: () => "Spaces and conversations from Google Chat.",
  href: "/chat",
  listBeside: true,
  icon: simpleIcon(siGooglechat),
  category: "work",
  services: ["mcp-portal", "google-chat"],
  color: "pink",
  alpha: {
    reasons: [
      () => "You can read conversations in Graffiti, but replies open in Google Chat.",
      () => "Message search covers only the last 30 days.",
    ],
  },
  keywords: ["google chat", "messages", "spaces", "dm", "conversations"],
  search: {
    services: ["mcp-portal", "google-chat"],
    label: () => "Chat",
    noun: () => "Conversation",
    kind: "chat",
    pageSearch: {
      title: () => "Search messages",
      subtitle: () => "From the last 30 days",
      href: (query) => routeUrl("/chat/search/[query]", { params: { query } }),
    },
  },
});
