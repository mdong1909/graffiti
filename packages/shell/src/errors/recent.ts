/**
 * The last few failures this tab showed an error screen for, newest first, for a report to carry
 * (an app's feedback form): each screen's reference, what failed, and when. Kept in memory only,
 * so a reload forgets them. The page's and sections' boundaries record theirs as they catch them.
 */
export interface RecentFailure {
  /** What the screen gave to quote, or null when it had none. */
  reference: string | null;
  /** What failed, as the screen named it: "This page", or a section's heading. */
  where: string;
  status: number | null;
  message: string;
  /** Milliseconds since the epoch. */
  at: number;
}

const KEPT = 5;

let failures: ReadonlyArray<RecentFailure> = [];

/** Notes a failure an error screen is showing; the same reference twice is kept once. */
export function recordFailure(failure: RecentFailure): void {
  failures = [
    failure,
    ...failures.filter(({ reference }) => reference === null || reference !== failure.reference),
  ].slice(0, KEPT);
}

/** The failures this tab showed, newest first. */
export function recentFailures(): ReadonlyArray<RecentFailure> {
  return failures;
}
