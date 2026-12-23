// @ts-nocheck -- it reads records, and there is no server to type them yet

import { LINE_ACTOR, LINE_TARGET } from "@graffiti/shared/lines/lineSentence.ts";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { fbs } from "fbtee";
import { z } from "zod";

import type { JsonResult } from "../../records.ts";
import {
  inJiraWindow,
  isJqlUsername,
  JIRA_WINDOW_DAYS,
  JiraChangelogSchema,
  JiraUserSchema,
  parseJiraTime,
} from "./fields.ts";
import type { JiraUser } from "./fields.ts";

/**
 * What people did in Jira lately, for the activity lists of You and Your team: issues they
 * opened, issues they resolved, and for someone's own list, issues they changed otherwise.
 * Plain parsing, kept apart from the search so it can be tested.
 */

/** "Ada opened {issue}", and the same without who for a list of their own, for each action. */
export function jiraActivityLine(action: JiraActivity["action"]) {
  switch (action) {
    case "opened":
      return {
        sentence: fbs(
          [fbs.param("person", LINE_ACTOR), " opened ", fbs.param("issue", LINE_TARGET)],
          "Activity line: someone opened a Jira issue, like Ana opened EX-1 Fix the login page",
        ),
        own: fbs(
          ["Opened ", fbs.param("issue", LINE_TARGET)],
          "Activity line about opening a Jira issue, in a list that already names who did it",
        ),
      };
    case "resolved":
      return {
        sentence: fbs(
          [fbs.param("person", LINE_ACTOR), " resolved ", fbs.param("issue", LINE_TARGET)],
          "Activity line: someone resolved a Jira issue, like Ana resolved EX-1 Fix the login page",
        ),
        own: fbs(
          ["Resolved ", fbs.param("issue", LINE_TARGET)],
          "Activity line about resolving a Jira issue, in a list that already names who did it",
        ),
      };
    case "updated":
      return {
        sentence: fbs(
          [fbs.param("person", LINE_ACTOR), " updated ", fbs.param("issue", LINE_TARGET)],
          "Activity line: someone changed a Jira issue, like Ana updated EX-1 Fix the login page",
        ),
        own: fbs(
          ["Updated ", fbs.param("issue", LINE_TARGET)],
          "Activity line about changing a Jira issue, in a list that already names who did it",
        ),
      };
  }
}

/** One thing someone did to an issue. */
export interface JiraActivity {
  key: string;
  title: string;
  action: "opened" | "resolved" | "updated";
  /** When, in ms since the epoch. */
  at: number;
  /** Who did it, by their Jira username (People's) and the name Jira shows. */
  person: { username: string; name: string };
  /** The issue in Jira. */
  url: string;
}

export const ActivitySearchSchema = z
  .object({
    issues: z.array(
      z
        .object({
          key: z.string(),
          fields: z
            .object({
              summary: z.string(),
              created: z.string().nullish(),
              reporter: JiraUserSchema.nullish(),
            })
            .loose(),
          changelog: JiraChangelogSchema.nullish(),
        })
        .loose(),
    ),
  })
  .loose();

export type ActivitySearch = z.infer<typeof ActivitySearchSchema>;

/** Most people one search names, as the wiki's searches cap them, so a big team's URL fits. */
export const MAX_JQL_USERNAMES = 100;

/** The usernames JQL can safely name, lowercased, each once and at most `MAX_JQL_USERNAMES`. */
export function jqlUsernames(usernames: ReadonlyArray<string>): Array<string> {
  return [...new Set(usernames.map((name) => name.toLowerCase()))]
    .filter((name) => isJqlUsername(name))
    .slice(0, MAX_JQL_USERNAMES);
}

/**
 * The JQL for what `usernames` did lately: issues they opened or resolved, and with `updated`
 * (someone's own list, one username), every issue they changed. `updatedBy` fails for anyone
 * Jira doesn't know, so it's only used for the reader themself. `null` when there's nobody to ask about.
 */
export function jiraActivityJql(
  usernames: ReadonlyArray<string>,
  { updated = false }: { updated?: boolean } = {},
): string | null {
  const people = jqlUsernames(usernames);
  if (people.length === 0) {
    return null;
  }
  const list = people.map((name) => `"${name}"`).join(", ");
  const window = `-${JIRA_WINDOW_DAYS}d`;
  const clauses = [
    `(reporter in (${list}) AND created >= ${window})`,
    `(assignee in (${list}) AND resolved >= ${window})`,
  ];
  const [only] = people;
  if (updated && only && people.length === 1) {
    clauses.push(`issuekey in updatedBy("${only}", "${window}")`);
  }
  return `${clauses.join(" OR ")} ORDER BY updated DESC`;
}

/** Someone as an activity names them. */
function person(user: JiraUser): JiraActivity["person"] {
  return { username: user.name.toLowerCase(), name: user.displayName ?? user.name };
}

/**
 * The latest thing one of `usernames` did to each issue in `search` within the window before
 * `now`, newest first: resolving or opening it, or with `updated`, failing those, any other
 * change. Who resolved an issue is read from its history, not its assignee.
 */
export function parseJiraActivity(
  search: ActivitySearch,
  usernames: ReadonlyArray<string>,
  origin: string,
  now: number,
  { updated = false }: { updated?: boolean } = {},
): Array<JiraActivity> {
  const people = new Set(jqlUsernames(usernames));
  const ours = (user: JiraUser | null | undefined): user is JiraUser =>
    !!user && (people.has(user.name.toLowerCase()) || people.has(user.key?.toLowerCase() ?? ""));
  const inWindow = (at: number | null): at is number => inJiraWindow(at, now);

  const found: Array<JiraActivity> = [];
  for (const issue of search.issues) {
    const candidates: Array<{ action: JiraActivity["action"]; at: number; user: JiraUser }> = [];
    const created = parseJiraTime(issue.fields.created);
    if (ours(issue.fields.reporter) && inWindow(created)) {
      candidates.push({ action: "opened", at: created, user: issue.fields.reporter });
    }
    for (const history of issue.changelog?.histories ?? []) {
      const at = parseJiraTime(history.created);
      if (!ours(history.author) || !inWindow(at)) {
        continue;
      }
      const resolved = history.items.some((item) => item.field === "resolution" && item.to);
      if (resolved) {
        candidates.push({ action: "resolved", at, user: history.author });
      } else if (updated) {
        candidates.push({ action: "updated", at, user: history.author });
      }
    }
    // Opening or resolving it says more than the edits around it, so those win.
    const latest = candidates.sort(
      (a, b) => Number(a.action === "updated") - Number(b.action === "updated") || b.at - a.at,
    )[0];
    if (latest) {
      found.push({
        key: issue.key,
        title: issue.fields.summary,
        action: latest.action,
        at: latest.at,
        person: person(latest.user),
        url: new URL(`/browse/${issue.key}`, origin).href,
      });
    }
  }
  return found.sort((a, b) => b.at - a.at);
}

/**
 * Searches for what `usernames` did and reads the answer; `undefined` when Jira couldn't
 * answer, so nothing is kept. `updatedBy` makes Jira refuse the whole search (400, "This user
 * doesn't exist") for a username it doesn't know, which `reporter in` and `assignee in` take
 * as matching no one. So when Jira refuses the search with `updatedBy`, it's run again without it:
 * someone whose Jira username isn't People's still gets the issues they opened and resolved.
 * Only that refusal is retried, and `onRefused` is told; a server error, a rate limit or a
 * timeout leaves it to the next request.
 */
export async function findJiraActivity({
  search,
  usernames,
  origin,
  now,
  updated = false,
  onRefused,
}: {
  search: (jql: string) => Promise<JsonResult<ActivitySearch>>;
  usernames: ReadonlyArray<string>;
  origin: string;
  now: number;
  updated?: boolean;
  onRefused?: (jql: string) => void;
}): Promise<Array<JiraActivity> | undefined> {
  const jql = jiraActivityJql(usernames, { updated });
  if (!jql) {
    return [];
  }
  let result = await search(jql);
  const fallback = updated ? jiraActivityJql(usernames) : null;
  if (result.status === "failed" && result.httpStatus === 400 && fallback) {
    onRefused?.(jql);
    result = await search(fallback);
  }
  return result.status === "ok"
    ? parseJiraActivity(result.data, usernames, origin, now, { updated })
    : undefined;
}

/**
 * Calls `log` the first time each key is passed, and not again for it. It forgets everything
 * once it holds `max` keys, so a long-lived Worker's memory stays bounded; a key may then log again.
 */
export function onceEach(log: (key: string) => void, max = 2000): (key: string) => void {
  const seen = new Set<string>();
  return (key) => {
    if (seen.has(key)) {
      return;
    }
    if (seen.size >= max) {
      seen.clear();
    }
    seen.add(key);
    log(key);
  };
}
