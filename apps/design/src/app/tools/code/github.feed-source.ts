import { serviceLook } from "../../client/services/serviceLook.ts";
import { defineFeedSource } from "../feed/defineFeedSource.ts";

/**
 * What someone did on public GitHub, for people who connected their GitHub account: pull
 * requests, issues, releases, and pushes. Read as Graffiti's GitHub App, so viewers connect nothing.
 */
export default defineFeedSource({
  id: "github",
  label: () => serviceLook("github").name,
  icon: serviceLook("github").icon,
  color: serviceLook("github").color,
  group: "Work",
  offered: "person-or-team",
  read: "viewer",
  reads: ["github"],
});
