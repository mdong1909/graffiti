import { serviceLook } from "../../client/services/serviceLook.ts";
import { defineFeedSource } from "../feed/defineFeedSource.ts";
import ticketsTool from "../tickets/tool.ts";

/** Jira issues someone opened or resolved, searched as the viewer. */
export default defineFeedSource({
  id: "jira",
  label: () => serviceLook("jira").name,
  // Its lines are tickets, so they take the Tickets tool's look.
  icon: ticketsTool.icon,
  color: ticketsTool.color,
  group: "Work",
  offered: "person-or-team",
  read: "viewer",
  service: "jira",
});
