import { GitBranchIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";

import { defineTool } from "../define.ts";
import { CODE } from "./copy.ts";

export default defineTool({
  name: CODE,
  description: () =>
    fbs(
      "Repositories, merge requests, and pipelines.",
      "Description of the Code tool, shown in All tools, in search, and as a tip on its name",
    ),
  href: "/code",
  icon: GitBranchIcon,
  category: "work",
  services: ["gitlab", "sourcebot", "github"],
  color: "blue",
  keywords: [
    "repositories",
    "repos",
    "merge requests",
    "mr",
    "pull requests",
    "pr",
    "review",
    "pipelines",
    "ci",
    "code search",
    "gitlab",
    "github",
  ],
  search: {
    services: ["sourcebot", "gitlab"],
    label: CODE,
    noun: () =>
      fbs(
        "Code",
        "What one code search result is called, a file's matched lines, in mixed search results",
      ),
    kind: "code",
    minQueryLength: 3,
    filters: ["code-repository", "service"],
  },
  // GitLab's to-dos and reviews waiting on you (`notifications.server.ts`), once GitLab is connected.
  notifications: { reads: "gitlab" },
  alpha: {
    reasons: [
      () =>
        fbs(
          "Only GitLab so far; GitHub repositories and pull requests aren’t in Graffiti yet.",
          "Why the Code tool is in alpha, listed when someone hovers over its Alpha badge",
        ),
      () =>
        fbs(
          "You can read merge requests in Graffiti, but reviewing, commenting, and merging open in GitLab.",
          "Why the Code tool is in alpha, listed when someone hovers over its Alpha badge",
        ),
    ],
  },
});
