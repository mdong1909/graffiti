import { z } from "zod";

import { findIssues } from "../../../tools/issues/find-issues.server";
import type { AiReader } from "../ai-reader";
import { describeIssue, ISSUE_STATUSES } from "../describe-issue";
import { answerText, describePage, formatMoment, toName } from "../write-answer";

const ZDaySchema = z.iso.date();

export const ZListIssuesInputSchema = z.object({
  status: z
    .enum(["open", "to_do", "in_progress", "done", "any"])
    .default("open")
    .describe('"open" is everything that isn\'t done.'),
  overdue: z.boolean().optional().describe("Only those past their due date."),
  owner: z.string().trim().min(1).max(100).optional().describe("The owner's name, or part of it."),
  vendor: z.string().trim().min(1).max(100).optional().describe("A vendor's name, or part of it."),
  tag: z.string().trim().min(1).max(100).optional().describe("The name of a tag, or part of it."),
  updated_from: ZDaySchema.optional().describe("Updated on this day or later, as YYYY-MM-DD."),
  not_updated_since: ZDaySchema.optional().describe(
    "With no update on or after this day, as YYYY-MM-DD.",
  ),
  page: z.number().int().min(1).max(1000).default(1),
});

const PER_PAGE = 20;

export const listIssues = async (
  { connection, membership, now }: AiReader,
  {
    status,
    overdue,
    owner,
    vendor,
    tag,
    updated_from: from,
    not_updated_since: quietSince,
    page,
  }: z.infer<typeof ZListIssuesInputSchema>,
) => {
  const issues = await findIssues({ member: membership, viewerId: connection.userId, now });

  const found = issues.filter((issue) => {
    const updatedOn = formatMoment(issue.updatedAt, issue.timeZone).slice(0, 10);

    return (
      (status === "any" ||
        (status === "open" ? issue.status !== "DONE" : issue.status === ISSUE_STATUSES[status])) &&
      (overdue === undefined || issue.isOverdue === overdue) &&
      (owner === undefined || has(toName(issue.ownerName), owner)) &&
      (vendor === undefined || issue.vendors.some(({ name }) => has(name, vendor))) &&
      (tag === undefined || issue.categories.some(({ name }) => has(name, tag))) &&
      (from === undefined || updatedOn >= from) &&
      (quietSince === undefined || updatedOn < quietSince)
    );
  });

  return answerText(
    describePage({ page, perPage: PER_PAGE, total: found.length }),
    ...found
      .slice((page - 1) * PER_PAGE, page * PER_PAGE)
      .map((issue) => `\n${describeIssue(issue)}`),
  );
};

const has = (text: string, part: string) => text.toLowerCase().includes(part.toLowerCase());
