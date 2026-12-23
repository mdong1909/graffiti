import { SirenIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";

import { defineFeedSource } from "../feed/defineFeedSource.ts";

/** Cloudflare's incidents, from the Jira INCIDENT project: who raised and led them, and when they were resolved. */
export default defineFeedSource({
  id: "incidents",
  label: () =>
    fbs(
      "Incidents",
      "Name of the feed source listing incidents raised, led, and resolved, in feed filters",
    ),
  icon: SirenIcon,
  color: "red",
  group: "Production",
  // A person's or team's feed has the incidents they raised or led.
  offered: "both",
  read: "shared",
  service: "jira",
});
