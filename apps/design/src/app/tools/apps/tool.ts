import { AppWindowIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";

import { defineTool } from "../define.ts";

/** The tool's name, which also heads its results in search. */
const APPS = () =>
  fbs("Apps", "Name of the tool that lists internal apps, also heading its results in search");

export default defineTool({
  name: APPS,
  description: () =>
    fbs(
      "Internal apps your colleagues built.",
      "Description of the Apps tool, shown in All tools, in search, and as a tip on its name",
    ),
  href: "/apps",
  icon: AppWindowIcon,
  category: "work",
  services: ["backstage"],
  color: "cyan",
  keywords: ["internal tools", "directory", "launcher", "websites", "dashboards"],
  alpha: {
    reasons: [
      () =>
        fbs(
          "Most apps open in a new tab, since few support opening inside Graffiti yet.",
          "Why the Apps tool is in alpha, listed when someone hovers over its Alpha badge",
        ),
      () =>
        fbs(
          "The directory is new, so many internal apps aren’t listed yet.",
          "Why the Apps tool is in alpha, listed when someone hovers over its Alpha badge",
        ),
    ],
  },
  search: {
    services: [],
    label: APPS,
    noun: () => fbs("App", "What one result from the Apps tool is called in mixed search results"),
    kind: "app",
  },
  notifications: {},
});
