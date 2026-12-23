/** How a job's run ended, or `running` while it goes. */
export type JobOutcome = "running" | "done" | "failed" | "skipped";

export const JOB_OUTCOMES = ["running", "done", "failed", "skipped"] as const;

/** Who held a job, why, and when. */
export interface JobHold {
  byEmail: string;
  reason: string;
  at: number;
}

/** One run of a job, as the admin page shows it. */
export interface JobRun {
  scheduledAt: number;
  startedAt: number;
  endedAt: number | null;
  outcome: JobOutcome;
  note: string | null;
}

/** A job's hold and its latest runs, newest first. */
export interface JobStatus<Job extends string = string> {
  job: Job;
  hold: JobHold | null;
  runs: Array<JobRun>;
}

/** A job with the words the admin page shows for it. */
export interface JobListItem<Job extends string = string> extends JobStatus<Job> {
  /** A word or two, sentence case: "Settle settings". */
  label: string;
  /** What it does, in a sentence. */
  description: string;
}
