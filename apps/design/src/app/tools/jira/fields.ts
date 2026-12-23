import { z } from "zod";

/**
 * Pieces every Jira search of Graffiti's shares: the user and change history shapes, reading
 * Jira's times, the two weeks Graffiti looks back over, and which usernames are safe in JQL.
 */

/** How far back Graffiti's Jira lists reach (activity, notifications), in days. */
export const JIRA_WINDOW_DAYS = 14;
const JIRA_WINDOW_MS = JIRA_WINDOW_DAYS * 24 * 60 * 60 * 1000;

/** How far ahead of the clock a time may be and still count, for servers' clocks that drift. */
const CLOCK_SLACK_MS = 60_000;

/** Usernames safe to put in JQL: People's, which are email local parts. */
const JQL_USERNAME = /^[\w.-]+$/;

/** Whether `username` can go into a JQL string as is: nothing that could close the quotes. */
export function isJqlUsername(username: string): boolean {
  return JQL_USERNAME.test(username);
}

export const JiraUserSchema = z
  .object({
    name: z.string(),
    key: z.string().nullish(),
    displayName: z.string().nullish(),
    emailAddress: z.string().nullish(),
  })
  .loose();

export type JiraUser = z.infer<typeof JiraUserSchema>;

/** An issue's change history, from a search with `expand=changelog`. */
export const JiraChangelogSchema = z
  .object({
    histories: z.array(
      z
        .object({
          id: z.string().nullish(),
          author: JiraUserSchema.nullish(),
          created: z.string(),
          items: z.array(z.object({ field: z.string(), to: z.string().nullish() }).loose()),
        })
        .loose(),
    ),
  })
  .loose();

/** A Jira time in ms since the epoch, or null when it's missing or unreadable. */
export function parseJiraTime(value: string | null | undefined): number | null {
  const at = value ? Date.parse(value) : Number.NaN;
  return Number.isFinite(at) ? at : null;
}

/** Whether `at` falls in the window before `now` (and isn't more than a minute ahead of it). */
export function inJiraWindow(at: number | null, now: number): at is number {
  return at !== null && at >= now - JIRA_WINDOW_MS && at <= now + CLOCK_SLACK_MS;
}
