import adminTool from "../admin/tool.ts";
import appsTool from "../apps/tool.ts";
import emojiTool from "../emoji/tool.ts";
import feedbackTool from "../feedback/tool.ts";
import { SOURCE_LOOKS } from "../news/looks.ts";
import newsTool from "../news/tool.ts";
import peopleTool from "../people/tool.ts";
import permissionsTool from "../permissions/tool.ts";
import teamsTool from "../teams/tool.ts";
import { defineFeedSource } from "./defineFeedSource.ts";
import type { SourceLook } from "./defineFeedSource.ts";

/** A tool's look, for the lines of its events. */
function toolLook(tool: Pick<SourceLook, "icon" | "color"> & { name: () => string }): SourceLook {
  return { label: tool.name, icon: tool.icon, color: tool.color };
}

/** Graffiti's own event log (`docs/event-log.md`): what people did in Graffiti that's public. */
export default defineFeedSource({
  id: "graffiti",
  label: () => "Graffiti",
  icon: SOURCE_LOOKS.graffiti.icon,
  color: "plum",
  group: "Company",
  offered: "both",
  read: "shared",
  // Each tool's events take its look (`activity.ts`'s `graffitiSource` says which). The rest are
  // Graffiti's.
  looks: {
    emoji: toolLook(emojiTool),
    admin: toolLook(adminTool),
    wall: toolLook(peopleTool),
    team: toolLook(teamsTool),
    apps: toolLook(appsTool),
    feedback: toolLook(feedbackTool),
    access: toolLook(permissionsTool),
    "news-story": toolLook(newsTool),
  },
});
