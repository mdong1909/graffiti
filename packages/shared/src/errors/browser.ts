import { z } from "zod";

import { isFailureMessage } from "./describe.ts";

/** The route each app takes browser error reports at (`browserErrorResponse`). */
export const BROWSER_ERRORS_PATH = "/api/browser-errors";

/** The most own lines of a stack a report has. */
export const MAX_REPORTED_FRAMES = 10;

/**
 * What a browser tells the server of a failure on a page, for the app's logs. It holds nothing the
 * page showed: no message but the known wordings, no address but the page's pattern. The browser
 * builds it that way, and the server checks each field again, since anyone signed in can post one.
 */
export const BrowserErrorReport = z.strictObject({
  /** What failed: the page, a section, a small part, or something no boundary caught. */
  kind: z.enum(["page", "section", "part", "uncaught"]),
  /** A small part's name, fixed in code ("PersonCard"). A section's is its heading, so it has none. */
  part: z
    .string()
    .regex(/^[A-Za-z][\w .-]{0,60}$/)
    .nullable(),
  /** What the error screen gave to quote. */
  reference: z
    .string()
    .regex(/^[\w-]{1,40}$/)
    .nullable(),
  /** What `describeFailure` says of it. */
  message: z.string().max(400).refine(isFailureMessage),
  /** The page's pattern, `/people/[username]`, or null where no page matches. */
  page: z
    .string()
    .regex(/^\/[\w\-./[\]()]{0,200}$/)
    .nullable(),
  /** The commit the page was built from. */
  build: z
    .string()
    .regex(/^[0-9a-f]{7,40}$/)
    .nullable(),
  /** Where it was in the app's own scripts, newest call first: `assets/Page-a1b2.js:1:204`. */
  stack: z
    .array(z.string().regex(/^assets\/[\w.-]{1,120}\.js:\d{1,7}:\d{1,7}$/))
    .max(MAX_REPORTED_FRAMES),
});
export type BrowserErrorReport = z.infer<typeof BrowserErrorReport>;

/** The report in a request's body, or null when it holds anything else. */
export function parseBrowserErrorReport(body: string): BrowserErrorReport | null {
  try {
    return BrowserErrorReport.parse(JSON.parse(body));
  } catch {
    return null;
  }
}
