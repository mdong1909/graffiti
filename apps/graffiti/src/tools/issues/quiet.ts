import type { IssueStatus } from "@graffiti/shared/records/enums.ts";

import { getDaysBetween } from "../files/file-status";

const QUIET_AFTER_DAYS = 7;

type IssueDays = {
  status: IssueStatus;
  /** The day of its last update, or the day it was opened. */
  updatedOn: string;
};

/** How many days an unfinished issue has gone without an update, once that is a week. Null before then. Days are `YYYY-MM-DD`. */
export const getQuietDays = ({ status, updatedOn }: IssueDays, today: string) => {
  const days = getDaysBetween(updatedOn, today);

  return status !== "DONE" && days >= QUIET_AFTER_DAYS ? days : null;
};

/** The feed says it once a week while an issue stays quiet. */
export const isQuietReportDue = (
  { reportedOn, ...issue }: IssueDays & { reportedOn: string | null },
  today: string,
) =>
  getQuietDays(issue, today) !== null &&
  (reportedOn === null || getDaysBetween(reportedOn, today) >= QUIET_AFTER_DAYS);

export const isOverdue = (
  { status, dueOn }: { status: IssueStatus; dueOn: string | null },
  today: string,
) => status !== "DONE" && dueOn !== null && dueOn < today;
