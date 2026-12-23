import { defineFeedSource } from "../feed/defineFeedSource.ts";
import newsTool from "./tool.ts";

/** Stories from every Company Hub source, credited to their authors. */
export default defineFeedSource({
  id: "news",
  label: () => "News",
  icon: newsTool.icon,
  color: newsTool.color,
  group: "Company",
  offered: "both",
  // Confluence-backed sources are read as the viewer, as the News page reads them.
  read: "viewer",
});
