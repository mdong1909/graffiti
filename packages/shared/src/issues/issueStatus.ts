import type { BadgeTone } from "../badgeTone.ts";
import { IssueStatus } from "../records/enums.ts";

export const ISSUE_STATUS_NAMES: Readonly<Record<IssueStatus, string>> = {
  [IssueStatus.TODO]: "To do",
  [IssueStatus.DOING]: "In progress",
  [IssueStatus.DONE]: "Done",
};

export const ISSUE_STATUS_TONES: Readonly<Record<IssueStatus, BadgeTone>> = {
  [IssueStatus.TODO]: "neutral",
  [IssueStatus.DOING]: "info",
  [IssueStatus.DONE]: "positive",
};
