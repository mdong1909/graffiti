import type { CiCheckState } from "./checks.ts";
import type { GitChangeRef } from "./repository.ts";

/**
 * A pull request (GitHub) or merge request (GitLab) in one shape, read by each host's reader.
 * Apps add what only they need (record IDs, resolved people, a repository's language) on top.
 */

export type GitChangeState = "open" | "merged" | "closed";

/** How one reviewer stands on a change. */
export type GitReviewState = "approved" | "requestedChanges" | "reviewed" | "waiting";

/** Someone on a Git host, as the host names them. */
export interface GitPerson {
  readonly username: string;
  readonly name: string;
  /** Set only for a bot or service account, which has no person or photo behind it. */
  readonly bot?: true;
}

export interface GitReviewer extends GitPerson {
  readonly state: GitReviewState;
}

/** A change's checks together: a GitLab pipeline, or a GitHub commit's check runs. */
export interface GitCheckRollup {
  /** The host's ID for it: a pipeline's number, or the commit a GitHub rollup is for. */
  readonly id: string;
  readonly state: CiCheckState;
  readonly url: string | null;
}

export interface GitChangeRequest {
  readonly ref: GitChangeRef;
  /** Its repository's display name on the host. */
  readonly repositoryName: string;
  readonly title: string;
  readonly url: string;
  readonly state: GitChangeState;
  readonly draft: boolean;
  readonly author: GitPerson | null;
  /** Milliseconds since the epoch. */
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly mergedAt: number | null;
  readonly sourceBranch: string;
  readonly targetBranch: string;
  readonly checks: GitCheckRollup | null;
  readonly approvedBy: ReadonlyArray<GitPerson>;
  readonly reviewers: ReadonlyArray<GitReviewer>;
  readonly comments: number;
}

/**
 * What a host takes longest to work out about a change: whether its approval rules are met, and
 * its size. Lists read these separately, one change at a time.
 */
export interface GitChangeDetails {
  readonly approved: boolean;
  /** Approvals still needed, when the repository requires some. */
  readonly approvalsLeft: number | null;
  readonly diff: {
    readonly additions: number;
    readonly deletions: number;
    readonly files: number;
  } | null;
}
