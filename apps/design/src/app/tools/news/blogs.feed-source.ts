import { BlogPostIcon } from "@graffiti/ui/conceptIcons";

import { defineFeedSource } from "../feed/defineFeedSource.ts";
import wikiTool from "../wiki/tool.ts";

/** Blog posts in the wiki's team spaces, credited to their authors. */
export default defineFeedSource({
  id: "blogs",
  label: () => "Wiki blogs",
  icon: BlogPostIcon,
  color: wikiTool.color,
  group: "Company",
  offered: "both",
  read: "viewer",
  service: "confluence",
});
