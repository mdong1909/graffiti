/**
 * What GitHub references draw from a pull request's, issue's or repository's answer: where it
 * is on GitHub, and the icon, color and words for its kind and state. Shared by `GitHubLink`
 * and `GitHubCard`.
 */

import type {
  GraffitiMergeRequestCard,
  GraffitiTicketCard,
} from "@graffiti/shared/connect/cards.ts";
import { mergeRequestLook, ticketLook } from "@graffiti/ui/connect/cardLooks";
import type { GraffitiCardLook } from "@graffiti/ui/connect/cardLooks";

import type { GitHubItem } from "../../records.ts";
import { parseGitHubItemId } from "../../shared/github.ts";
import { ORIGINS } from "../../shared/origins.ts";
import { serviceLook } from "../services/serviceLook.ts";

/** Its page on GitHub, from its `owner/name#12` id. */
export function githubUrl(id: string): string {
  const parsed = parseGitHubItemId(id);
  if (!parsed) {
    return ORIGINS.github;
  }
  const repo = `${ORIGINS.github}/${parsed.owner}/${parsed.name}`;
  // GitHub sends `/issues/12` on to the pull request when 12 is one.
  return parsed.number === null ? repo : `${repo}/issues/${parsed.number}`;
}

/** What a reference draws for an item's kind and state: `@graffiti/shared/connect/contract.ts`'s looks, which other apps' cards share. */
export type GitHubItemLook = GraffitiCardLook;

const REPO_LOOK: GitHubItemLook = {
  icon: serviceLook("github").icon,
  color: "gray",
  label: "Repository",
};

/** What the card and the look read of the link's answer; GitHub's fields are null when it has none. */
export type GitHubItemFields = { id: string } & {
  [Key in "kind" | "state" | "repository" | "number" | "title" | "author"]: GitHubItem[Key] | null;
};

export function lookOf(item: GitHubItemFields): GitHubItemLook | null {
  if (!item.kind) {
    return null;
  }
  const state = item.state ?? "open";
  if (item.kind === "repo") {
    return REPO_LOOK;
  }
  return item.kind === "pull"
    ? mergeRequestLook("github", state)
    : ticketLook("github", state === "merged" || state === "closed");
}

/**
 * A pull request or issue as the card other apps draw too (`GraffitiCard`), from the link's
 * answer; null for a repository, or an item GitHub didn't answer for.
 */
export function githubItemCard(
  item: GitHubItemFields & { url: string | null },
): GraffitiMergeRequestCard | GraffitiTicketCard | null {
  if (!item.url || !item.repository || item.number === null || !item.kind || item.kind === "repo") {
    return null;
  }
  const state = item.state ?? "open";
  const shared = {
    id: `${item.repository}#${item.number}`,
    title: item.title ?? item.id,
    summary: null,
    facts: item.author ? [`by ${item.author}`] : [],
    url: item.url,
  };
  return item.kind === "pull"
    ? { kind: "mergeRequest", ...shared, state, source: "github" }
    : {
        kind: "ticket",
        ...shared,
        state: null,
        done: state === "merged" || state === "closed",
        source: "github",
        priority: null,
        assignee: null,
      };
}
