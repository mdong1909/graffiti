import { defineFeedSource } from "../feed/defineFeedSource.ts";
import changesTool from "./tool.ts";

/** Releases people moved along in Release Manager, from the Changelog. */
export default defineFeedSource({
  id: "deploys",
  label: () => "Deploys",
  icon: changesTool.icon,
  color: changesTool.color,
  group: "Production",
  offered: "both",
  read: "shared",
  service: "changelog",
});
