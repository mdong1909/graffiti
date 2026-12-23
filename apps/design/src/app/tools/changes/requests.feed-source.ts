import { TicketIcon } from "@phosphor-icons/react";

import { defineFeedSource } from "../feed/defineFeedSource.ts";

/** Change requests people filed or moved along: urgent ones company-wide, all of a person's or team's. */
export default defineFeedSource({
  id: "requests",
  label: () => "Change requests",
  icon: TicketIcon,
  color: "cyan",
  group: "Production",
  offered: "both",
  read: "shared",
  // Company-wide lines are read from Jira; a person's or team's from the Changelog.
  service: "jira",
  needs: { person: { services: ["changelog"] }, team: { services: ["changelog"] } },
});
