import { fbs, fbt } from "fbtee";
import type { ReactNode } from "react";

import type { ReviewState } from "./gitlab.ts";

/**
 * Copy the Code tool shows in more than one file, written once so it reads, and is translated,
 * the same everywhere.
 */

/** The tool's name, which also heads its results in search and titles its tab. */
export const CODE = () =>
  fbs(
    "Code",
    "Name of the tool for repositories, merge requests, and pipelines, also heading its results in search",
  );

/** The homepage panel of merge requests waiting on the viewer's review, and its heading. */
export const REVIEWS_WAITING_ON_YOU = () =>
  fbs(
    "Reviews waiting on you",
    "Name and heading of the homepage panel of GitLab merge requests waiting on your review",
  );

/** The homepage panel of the viewer's own open merge requests, and its heading. */
export const YOUR_MERGE_REQUESTS = () =>
  fbs(
    "Your merge requests",
    "Name and heading of the homepage panel of your own open GitLab merge requests",
  );

/** A merge request's state once merged, as its badge, its row's mark, or its standing. */
export const MERGED = () =>
  fbs(
    "Merged",
    "State of a GitLab merge request that was merged, on its badge, its row's mark, or the line under its title",
  );

/** A merge request's state once closed without merging. */
export const CLOSED = () =>
  fbs(
    "Closed",
    "State of a GitLab merge request closed without merging, on its badge or the line under its title",
  );

/** A merge request marked as a draft. */
export const DRAFT = () =>
  fbs(
    "Draft",
    "State of a GitLab merge request marked as a draft, on its badge or the line under its title",
  );

/** A merge request with every approval it needs. */
export const APPROVED = () =>
  fbs(
    "Approved",
    "State of a GitLab merge request with every approval it needs, on its badge or the line under its title",
  );

/** A pipeline that failed, or a merge request whose pipeline did. */
export const PIPELINE_FAILED = () =>
  fbs(
    "Pipeline failed",
    "State of a GitLab pipeline that failed, or of a merge request whose pipeline failed",
  );

/** Before the time a repository last saw activity. */
export const ACTIVE = () =>
  fbs("Active", "Before the time a repository last saw activity, like Active 3 days ago");

/**
 * Where one reviewer stands on a merge request, as one sentence with them in it: a plain name in
 * a tooltip, or their `PersonName` on its page.
 */
export function reviewerStanding(state: ReviewState, reviewer: ReactNode) {
  switch (state) {
    case "approved":
      return fbt(
        [fbt.param("reviewer", reviewer), " approved"],
        "A reviewer approved a GitLab merge request, on its page or a tip on their face",
      );
    case "requestedChanges":
      return fbt(
        [fbt.param("reviewer", reviewer), " asked for changes"],
        "A reviewer asked for changes to a GitLab merge request, on its page or a tip on their face",
      );
    case "reviewed":
      return fbt(
        [fbt.param("reviewer", reviewer), " reviewed"],
        "A reviewer reviewed a GitLab merge request without deciding, on its page or a tip on their face",
      );
    case "waiting":
      return fbt(
        [fbt.param("reviewer", reviewer), " hasn’t reviewed yet"],
        "A reviewer hasn't reviewed a GitLab merge request yet, on its page or a tip on their face",
      );
  }
}

/** Where a reviewer stands, quietly after their name among a merge request's facts. */
export const REVIEWER_STANDS: Record<ReviewState, () => string> = {
  approved: () => fbs("approved", "After a reviewer's name on a GitLab merge request's page"),
  requestedChanges: () =>
    fbs("asked for changes", "After a reviewer's name on a GitLab merge request's page"),
  reviewed: () => fbs("reviewed", "After a reviewer's name on a GitLab merge request's page"),
  waiting: () => fbs("hasn’t reviewed", "After a reviewer's name on a GitLab merge request's page"),
};
