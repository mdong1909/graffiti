import { fbs } from "fbtee";

import { ORIGINS } from "../../shared/origins.ts";
import { isJqlUsername } from "../jira/fields.ts";

/**
 * The JQL behind each of the Jira tool's lists, what a search box's words become, and reading
 * an issue key out of whatever someone pastes. Kept apart from the requests so it's testable.
 */

/** How far back the recently updated, resolved, and mentioned lists reach, in days. */
export const RECENT_DAYS = 14;

/** The viewer's lists, each one JQL search as them. */
export const ISSUE_LISTS = [
  "yours",
  "assigned",
  "reported",
  "watching",
  "mentioned",
  "team",
  "recent",
  "resolved",
] as const;

export type IssueListName = (typeof ISSUE_LISTS)[number];

export function isIssueListName(value: string): value is IssueListName {
  return (ISSUE_LISTS as ReadonlyArray<string>).includes(value);
}

/** Most usernames put into one `in (…)`; a team larger than this is cut short. */
const MAX_TEAM = 60;

function quoted(usernames: ReadonlyArray<string>): string {
  return usernames.map((name) => `"${name}"`).join(", ");
}

/**
 * The JQL for one of the viewer's lists, or null when it can't be written: an unsafe username,
 * or a team list with nobody else on the team.
 */
export function listJql(
  list: IssueListName,
  username: string,
  team: ReadonlyArray<string> = [],
): string | null {
  if (!isJqlUsername(username)) {
    return null;
  }
  const me = `"${username}"`;
  const others = team.filter((name) => name !== username && isJqlUsername(name)).slice(0, MAX_TEAM);
  switch (list) {
    case "yours":
      return `(assignee = ${me} OR reporter = ${me}) AND resolution = Unresolved ORDER BY updated DESC`;
    case "assigned":
      return `assignee = ${me} AND resolution = Unresolved ORDER BY updated DESC`;
    case "reported":
      return `reporter = ${me} AND resolution = Unresolved ORDER BY updated DESC`;
    case "watching":
      // What's assigned to or reported by them is already in "yours".
      return `watcher = ${me} AND resolution = Unresolved AND (assignee != ${me} OR assignee is EMPTY) AND reporter != ${me} ORDER BY updated DESC`;
    case "mentioned":
      // Jira Server can't search for mentions, but its text index holds `[~jdoe]` as `jdoe`.
      return `(comment ~ "\\"${username}\\"" OR description ~ "\\"${username}\\"") AND updated >= -${RECENT_DAYS}d AND (assignee != ${me} OR assignee is EMPTY) ORDER BY updated DESC`;
    case "team":
      return others.length > 0
        ? `assignee in (${quoted([username, ...others])}) AND resolution = Unresolved ORDER BY updated DESC`
        : null;
    case "recent":
      return `(assignee = ${me} OR reporter = ${me} OR watcher = ${me}) AND updated >= -${RECENT_DAYS}d ORDER BY updated DESC`;
    case "resolved":
      return `assignee in (${quoted([username, ...others])}) AND resolved >= -${RECENT_DAYS}d ORDER BY resolved DESC`;
  }
}

/** A Jira issue key, `RM-123`. */
const ISSUE_KEY = /^[A-Z][A-Z0-9]{1,9}-[1-9]\d{0,6}$/;

export function isIssueKey(value: string): boolean {
  return ISSUE_KEY.test(value);
}

/** Longest JQL Graffiti sends; Jira's own limit is far above anything typed. */
export const MAX_JQL = 2000;

/** Characters Jira's text search reads as operators, dropped from plain words. */
const TEXT_OPERATORS = /[+\-&|!(){}[\]^~*?\\:"/]/g;

/** A Jira project's key: capital letters, digits, and underscores, starting with a letter. */
const PROJECT_KEY = /^[A-Z][A-Z0-9_]+$/;

/**
 * What words typed into the search box search for: the issue itself for a key, otherwise every
 * issue whose text has them, only in `project` (its key) when given, most recently updated
 * first. Null when nothing searchable is left, or `project` isn't a project key.
 */
export function wordsJql(words: string, project: string | null = null): string | null {
  const trimmed = words.trim();
  if (isIssueKey(trimmed.toUpperCase())) {
    return `key = ${trimmed.toUpperCase()}`;
  }
  if (project !== null && !PROJECT_KEY.test(project)) {
    return null;
  }
  const text = trimmed.replaceAll(TEXT_OPERATORS, " ").replaceAll(/\s+/g, " ").trim().slice(0, 200);
  if (!text) {
    return null;
  }
  return project
    ? `project = ${project} AND text ~ "${text}" ORDER BY updated DESC`
    : `text ~ "${text}" ORDER BY updated DESC`;
}

/**
 * What a `filter:<id>` list searches: the saved filter's JQL, or why it can't run when the id
 * isn't one of the viewer's favorite filters (an old link, someone else's filter).
 */
export function savedFilterQuery(
  filters: ReadonlyArray<{ id: string; jql: string }>,
  id: string,
): { jql: string | null; error: string | null } {
  const filter = filters.find((saved) => saved.id === id);
  return filter
    ? { jql: filter.jql, error: null }
    : {
        jql: null,
        error: fbs(
          "This isn’t one of your favorite filters in Jira.",
          "Warning in place of a saved filter's tickets on Tickets when the filter in the link isn't one of the viewer's favorites",
        ),
      };
}

/**
 * The issue key in what someone pasted: a key, a Jira link (`/browse/RM-1`, a board's
 * `selectedIssue=RM-1`), or a link to its page in Graffiti. Null when there's none.
 */
export function parseIssueKey(value: string): string | null {
  const trimmed = value.trim();
  if (isIssueKey(trimmed.toUpperCase())) {
    return trimmed.toUpperCase();
  }
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  const selected = url.searchParams.get("selectedIssue");
  const fromPath = /^\/(?:browse|jira)\/([A-Za-z][A-Za-z0-9]{1,9}-[1-9]\d{0,6})\/?$/.exec(
    url.pathname,
  )?.[1];
  const key = (fromPath ?? selected ?? "").toUpperCase();
  return isIssueKey(key) ? key : null;
}

/** Where a search opens in Jira's issue navigator. */
export function jiraSearchUrl(jql: string): string {
  const url = new URL("/issues/", ORIGINS.jira);
  url.searchParams.set("jql", jql);
  return url.href;
}

/** A ticket's page in Graffiti. */
export function ticketHref(key: string): string {
  return `/tickets/${key}`;
}
