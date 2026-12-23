/**
 * Where a CI check is, from any provider: a GitHub check run, a GitLab job or pipeline, or a run
 * of an app's own runner. `queued` is waiting for a runner; `manual` is waiting for someone to
 * start or approve it; `skipped` never ran because a rule left it out.
 */
export type CiCheckState =
  | "passed"
  | "failed"
  | "manual"
  | "running"
  | "queued"
  | "canceled"
  | "skipped";

/** The states, the ones that need someone first, so a summary reads the same in every app. */
export const CI_CHECK_STATES: ReadonlyArray<CiCheckState> = [
  "failed",
  "manual",
  "running",
  "queued",
  "passed",
  "canceled",
  "skipped",
];

/**
 * Where a change's checks stand together, or `null` with none: failed if any failed, then
 * canceled, waiting on someone, running and queued, and passed once every one passed or was
 * skipped.
 */
export function ciCheckRollup(states: ReadonlyArray<CiCheckState>): CiCheckState | null {
  if (states.length === 0) {
    return null;
  }
  const order: ReadonlyArray<CiCheckState> = ["failed", "canceled", "manual", "running", "queued"];
  return order.find((state) => states.includes(state)) ?? "passed";
}

/** A GitLab pipeline's or job's status (`PipelineStatusEnum`, `CiJobStatus`), in any case. */
export function gitlabCheckState(status: string): CiCheckState {
  switch (status.toUpperCase()) {
    case "SUCCESS":
      return "passed";
    case "FAILED":
      return "failed";
    case "RUNNING":
    case "CANCELING":
      return "running";
    case "CANCELED":
      return "canceled";
    case "SKIPPED":
      return "skipped";
    case "MANUAL":
      return "manual";
    default:
      // CREATED, WAITING_FOR_RESOURCE, PREPARING, PENDING, SCHEDULED, WAITING_FOR_CALLBACK.
      return "queued";
  }
}

/** A GitHub check run's `status` and `conclusion`, as its REST and GraphQL APIs give them. */
export function githubCheckRunState({
  status,
  conclusion,
}: {
  readonly status: string;
  readonly conclusion: string | null;
}): CiCheckState {
  switch (status.toLowerCase()) {
    case "completed":
      break;
    case "in_progress":
      return "running";
    case "waiting":
      // An environment's protection rule is waiting for a reviewer.
      return "manual";
    default:
      // queued, requested, pending.
      return "queued";
  }
  switch ((conclusion ?? "").toLowerCase()) {
    case "success":
    case "neutral":
      // GitHub counts a neutral check as passing a required check.
      return "passed";
    case "cancelled":
    case "stale":
      return "canceled";
    case "skipped":
      return "skipped";
    case "action_required":
      return "manual";
    default:
      // failure, timed_out, startup_failure.
      return "failed";
  }
}
