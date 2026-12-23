import { BellRingingIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";

import { defineTool } from "../define.ts";
import { ALERT, ALERTS } from "./copy.ts";

export default defineTool({
  name: ALERTS,
  description: () =>
    fbs(
      "Production alerts and who’s on call for them.",
      "Description of the Alerts tool, shown in All tools, in search, and as a tip on its name",
    ),
  href: "/alerts",
  icon: BellRingingIcon,
  category: "production",
  services: ["karma", "thanos", "pagerduty"],
  color: "red",
  keywords: [
    "alert",
    "alerts",
    "alertmanager",
    "karma",
    "firing",
    "silence",
    "silences",
    "on call",
    "oncall",
    "pagerduty",
    "page",
    "runbook",
  ],
  search: {
    label: ALERTS,
    noun: ALERT,
    kind: "alert",
    // A search may have to read every alert in production, so it waits for something to match.
    minQueryLength: 3,
    services: ["karma"],
  },
  alpha: {
    reasons: [
      () =>
        fbs(
          "Alerts are matched to services by their component label, so alerts without one only show in the company-wide list.",
          "Why the Alerts tool is in alpha, listed when someone hovers over its Alpha badge",
        ),
      () =>
        fbs(
          "Silences are read-only in Graffiti. Create or expire them in Karma.",
          "Why the Alerts tool is in alpha, listed when someone hovers over its Alpha badge",
        ),
    ],
  },
});
