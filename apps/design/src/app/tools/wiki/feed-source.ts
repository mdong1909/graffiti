import { defineFeedSource } from "../feed/defineFeedSource.ts";
import wikiTool from "./tool.ts";

/** Wiki pages someone edited last, searched in Confluence as the viewer. */
export default defineFeedSource({
  id: "wiki",
  label: () => "Wiki",
  icon: wikiTool.icon,
  color: wikiTool.color,
  group: "Work",
  offered: "person-or-team",
  read: "viewer",
  service: "confluence",
});
