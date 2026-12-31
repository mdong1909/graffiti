import { IssueStatus } from "@graffiti/shared/records/enums.ts";

import type { IssueDetails } from "../../tools/issues/find-issues.server";
import { formatIssuePath } from "../../tools/issues/paths";
import { cutText, formatMoment, joinLines, toLink, toName } from "./write-answer";

export const ISSUE_STATUSES = {
  to_do: IssueStatus.TODO,
  in_progress: IssueStatus.DOING,
  done: IssueStatus.DONE,
} as const;

const STATUS_WORDS = {
  TODO: "to do",
  DOING: "in progress",
  DONE: "done",
} as const;

const NEWS_LENGTH = 300;

export const describeIssue = (issue: IssueDetails) =>
  joinLines([
    `Issue ${issue.number}: ${issue.title}`,
    `status: ${STATUS_WORDS[issue.status]}`,
    `owner: ${toName(issue.ownerName)}`,
    issue.dueOn && `due: ${issue.dueOn}${issue.isOverdue ? " (overdue)" : ""}`,
    issue.vendors.length > 0 && `vendors: ${issue.vendors.map(({ name }) => name).join(", ")}`,
    issue.categories.length > 0 && `tags: ${issue.categories.map(({ name }) => name).join(", ")}`,
    `last update: ${formatMoment(issue.updatedAt, issue.timeZone)}${
      issue.quietDays ? ` (${issue.quietDays} days ago)` : ""
    }`,
    `latest: ${cutText(toLatest(issue.news), NEWS_LENGTH)}`,
    toLink(formatIssuePath(issue.number)),
  ]);

/** It starts with who did it, who may have only an email address. */
const toLatest = (news: string) => {
  const [first = "", ...rest] = news.split(" ");

  return [first.includes("@") ? toName(first) : first, ...rest].join(" ");
};
