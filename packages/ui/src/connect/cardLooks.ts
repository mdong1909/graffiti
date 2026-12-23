import type {
  GraffitiMergeRequestCard,
  GraffitiServiceCard,
  GraffitiTicketCard,
  GraffitiWikiCard,
} from "@graffiti/shared/connect/cards.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import {
  BookOpenTextIcon,
  CheckCircleIcon,
  CubeIcon,
  FileTextIcon,
  GitMergeIcon,
  GitPullRequestIcon,
  KanbanIcon,
  RecordIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

/**
 * What a card's mark draws for each kind and state: its icon, its color, and the words for what
 * it is ("Merged pull request"). Graffiti's own references read the same looks, so a pull request
 * is the same purple in a hover card, an inline reference and another app's thread.
 */
export interface GraffitiCardLook {
  icon: Icon;
  color: ToolColor | "gray";
  label: string;
}

/** A service: the Services tool's look in Graffiti. */
export const SERVICE_LOOK: GraffitiCardLook = { icon: CubeIcon, color: "indigo", label: "Service" };

/** A Jira issue: the Tickets tool's look in Graffiti. */
const JIRA_LOOK: GraffitiCardLook = { icon: KanbanIcon, color: "indigo", label: "Jira issue" };

const WIKI_LOOKS: Record<GraffitiWikiCard["source"], GraffitiCardLook> = {
  confluence: { icon: FileTextIcon, color: "blue", label: "Confluence page" },
  techdocs: { icon: BookOpenTextIcon, color: "blue", label: "TechDocs page" },
};

const GITHUB_ISSUE_LOOKS = {
  open: { icon: RecordIcon, color: "teal", label: "Open issue" },
  done: { icon: CheckCircleIcon, color: "violet", label: "Closed issue" },
} as const satisfies Record<string, GraffitiCardLook>;

/** Each state's look, with the state's word for `mergeRequestLook` to finish. */
const MERGE_REQUEST_LOOKS: Record<GraffitiMergeRequestCard["state"], GraffitiCardLook> = {
  open: { icon: GitPullRequestIcon, color: "teal", label: "Open" },
  draft: { icon: GitPullRequestIcon, color: "gray", label: "Draft" },
  merged: { icon: GitMergeIcon, color: "violet", label: "Merged" },
  closed: { icon: GitPullRequestIcon, color: "red", label: "Closed" },
};

/** A wiki page's look, by where it lives. */
export function wikiLook(source: GraffitiWikiCard["source"]): GraffitiCardLook {
  return WIKI_LOOKS[source];
}

/** A ticket's look: Jira's, or a GitHub issue's by whether it's closed. */
export function ticketLook(source: GraffitiTicketCard["source"], done: boolean): GraffitiCardLook {
  if (source === "jira") {
    return JIRA_LOOK;
  }
  return done ? GITHUB_ISSUE_LOOKS.done : GITHUB_ISSUE_LOOKS.open;
}

/** A merge request's look by its state, worded as its service names it ("Open pull request"). */
export function mergeRequestLook(
  source: GraffitiMergeRequestCard["source"],
  state: GraffitiMergeRequestCard["state"],
): GraffitiCardLook {
  const look = MERGE_REQUEST_LOOKS[state];
  return {
    ...look,
    label: `${look.label} ${source === "github" ? "pull request" : "merge request"}`,
  };
}

/** The look of a card drawn with `ReferenceCard`. */
export function graffitiCardLook(
  card: GraffitiServiceCard | GraffitiWikiCard | GraffitiTicketCard | GraffitiMergeRequestCard,
): GraffitiCardLook {
  switch (card.kind) {
    case "service":
      return SERVICE_LOOK;
    case "wiki":
      return wikiLook(card.source);
    case "ticket":
      return ticketLook(card.source, card.done);
    case "mergeRequest":
      return mergeRequestLook(card.source, card.state);
  }
}
