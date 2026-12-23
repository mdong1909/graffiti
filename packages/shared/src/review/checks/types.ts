import type { Embeddability } from "./embed.ts";
import type { Confusable, ForeignLetter } from "./skeleton.ts";

/**
 * How serious a check's finding is.
 *
 * - `pass`: nothing to look at.
 * - `warn`: worth a look; it doesn't stop approval.
 * - `fail`: something is wrong (a duplicate, a dead link). Only a duplicate stops submitting.
 * - `danger`: the submission imitates something people trust. The most severe result: the
 *   review shows it as a banner, approving it takes a written reason and a second admin, and
 *   the submitter is never told.
 */
export type CheckLevel = "pass" | "warn" | "fail" | "danger";

export const CHECK_LEVELS: ReadonlyArray<CheckLevel> = ["pass", "warn", "fail", "danger"];

/** One field of a lookalike, as submitted and as the thing it copies. */
export interface ImitationPair {
  field: "name" | "link";
  submitted: string;
  original: string;
}

/** What a lookalike imitates: a name people know, and each field side by side. */
export interface Imitation {
  what: string;
  pairs: Array<ImitationPair>;
}

/**
 * Why a listed site may now belong to someone else, for `nextLinkHealth` and a flag:
 *
 * - `answers-again`: nothing answered for days, and now something does.
 * - `back-from-hidden`: a link hidden for being dead answers again.
 * - `access-moved` / `access-dropped`: its sign-in went to another Access team, or to none.
 * - `redirects`: a redirect that stayed on the site now leaves it, or drops https.
 */
export type ChangedHands =
  | { why: "answers-again" }
  | { why: "back-from-hidden" }
  | { why: "access-moved"; from: string; to: string }
  | { why: "access-dropped"; from: string }
  | { why: "redirects"; location: string; insecure: boolean };

/**
 * What a check found, as a code and the values its sentence needs. Findings are stored with
 * their review and worded only when shown (`wordFinding`), so rewording one needs no migration.
 */
export type FindingCode =
  | { code: "domain-company"; zone: string }
  | { code: "domain-open"; zone: string }
  | { code: "domain-outside" }
  | { code: "embed"; result: Embeddability }
  | { code: "duplicate-listed"; title: string }
  | { code: "duplicate-same-host"; title: string }
  | { code: "duplicate-none" }
  | { code: "lookalike-none" }
  | { code: "lookalike-hidden"; characters: Array<string> }
  | { code: "lookalike-confusable"; target: string | null; letters: Array<Confusable> }
  | { code: "lookalike-foreign"; target: string | null; letters: Array<ForeignLetter> }
  | { code: "lookalike-punycode" }
  | { code: "lookalike-claims"; name: string; host: string | null }
  | { code: "lookalike-host"; host: string; name: string }
  | { code: "lookalike-zone"; zone: string }
  | { code: "lookalike-name"; name: string }
  | { code: "reachable"; accessTeam: string | null; signIn: boolean }
  /** `error` is `timeout`, `network`, `invalid`, or the HTTP status it responded with. */
  | { code: "unreachable"; error: string | null }
  | ({ code: "changed-hands" } & ChangedHands);

/** What one automatic check found about a submission, as stored with its review. */
export interface ReviewFinding {
  /** Stable, for code: `lookalike`, `duplicate`, `domain`, `liveness`, `embed`, `changed-hands`. */
  id: string;
  level: CheckLevel;
  found: FindingCode;
  imitation?: Imitation | undefined;
  /** Never shown to the submitter, pass or fail, so it can't be tuned against. */
  reviewerOnly?: boolean | undefined;
}

/**
 * A finding in words, as the reviewer and submitter read it: what `wordFinding` returns, and how
 * reviews stored findings before they were codes.
 */
export interface WordedFinding {
  id: string;
  /** A word or two: "Lookalike". */
  label: string;
  level: CheckLevel;
  /** A sentence: what was found, or that nothing was. */
  detail: string;
  imitation?: Imitation | undefined;
  reviewerOnly?: boolean | undefined;
}

/** A finding as a review's row holds it: a code, or words in a row stored before codes. */
export type StoredFinding = ReviewFinding | WordedFinding;

/** Whether any result is `danger`. */
export function hasDanger(checks: ReadonlyArray<StoredFinding>): boolean {
  return checks.some((check) => check.level === "danger");
}

/** The results a submitter may see: every one not marked `reviewerOnly`. */
export function forSubmitter<Finding extends StoredFinding>(
  checks: ReadonlyArray<Finding>,
): Array<Finding> {
  return checks.filter((check) => !check.reviewerOnly);
}
