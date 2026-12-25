/**
 * How full something is against its limit, the same for every limit in both apps: an account's
 * usage, a thread's context, an admin's cap. Fine, near it, or close to stopping work.
 */
export type LimitLevel = "ok" | "warn" | "bad";

/** The share of a limit from which it's amber, and admins hear about one of theirs. */
export const NEAR_LIMIT = 0.75;

/** The share of a limit from which it's red. */
const NEARLY_OUT = 0.9;

/** The level at `share` of a limit, from 0 to 1. */
export function limitLevel(share: number): LimitLevel {
  return share >= NEARLY_OUT ? "bad" : share >= NEAR_LIMIT ? "warn" : "ok";
}
