import { SHARED_CONCEPTS } from "@graffiti/ui/concepts";

import { serviceLook } from "../../client/services/serviceLook.ts";
import { defineFeedSource } from "../feed/defineFeedSource.ts";

/** GitLab merge requests someone opened or merged, read as the viewer. */
export default defineFeedSource({
  id: "gitlab",
  label: () => serviceLook("gitlab").name,
  icon: SHARED_CONCEPTS.merged.icon,
  color: SHARED_CONCEPTS.merged.color,
  group: "Work",
  offered: "person-or-team",
  read: "viewer",
  connection: "gitlab",
});
