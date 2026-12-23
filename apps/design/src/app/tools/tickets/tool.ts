import { KanbanIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";

import { defineTool } from "../define.ts";
import { TICKETS } from "./copy.ts";

export default defineTool({
  name: TICKETS,
  description: () =>
    fbs(
      "Jira tickets assigned to you and your team.",
      "Description of the Tickets tool, shown in All tools, in search, and as a tip on its name",
    ),
  href: "/tickets",
  icon: KanbanIcon,
  category: "work",
  services: ["jira"],
  color: "indigo",
  keywords: ["jira", "issues", "bugs", "projects", "boards", "sprints"],
  notifications: {
    service: "jira",
    connectPrompt: () =>
      fbs(
        "Connect Jira to get notified about ticket assignments and comments.",
        "Prompt in the notifications bell and the Inbox to connect Jira, for the Tickets tool's notifications",
      ),
  },
  search: {
    services: ["jira"],
    label: TICKETS,
    noun: () =>
      fbs("Ticket", "What one result from the Tickets tool is called in mixed search results"),
    kind: "ticket",
    minQueryLength: 3,
    filters: ["jira-project", "service"],
  },
  alpha: {
    reasons: [
      () =>
        fbs(
          "Lists can take up to a minute to show a change you made.",
          "Why the Tickets tool is in alpha, listed when someone hovers over its Alpha badge",
        ),
      () =>
        fbs(
          "A status change that requires more than a resolution opens in Jira.",
          "Why the Tickets tool is in alpha, listed when someone hovers over its Alpha badge",
        ),
      () =>
        fbs(
          "Boards, epics, and new tickets are still in Jira.",
          "Why the Tickets tool is in alpha, listed when someone hovers over its Alpha badge",
        ),
    ],
  },
});
