import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "../../../../db/client";
import { issues } from "../../../../db/schema/index";
import { formatFilePath } from "../../../tools/files/paths";
import { findIssueActivity } from "../../../tools/issues/find-issue-activity.server";
import { findIssues } from "../../../tools/issues/find-issues.server";
import { hideEmails, isVisibleIssue } from "../../../tools/issues/visible-issues.server";
import type { AiAnswer, AiReader } from "../ai-reader";
import { describeIssue } from "../describe-issue";
import { answerText, describePage, formatMoment, joinLines, toLink, toName } from "../write-answer";

export const ZReadIssueInputSchema = z.object({
  number: z.number().int().min(1).max(999_999_999).describe("The issue's number, as in Issue 42."),
  page: z
    .number()
    .int()
    .min(1)
    .max(1000)
    .default(1)
    .describe("Its comments and history come a page at a time, the latest first."),
});

const PER_PAGE = 40;

export const readIssue = async (
  { connection, membership, now }: AiReader,
  { number, page }: z.infer<typeof ZReadIssueInputSchema>,
): Promise<AiAnswer> => {
  const viewerId = connection.userId;
  const [row] = await db
    .select({
      id: issues.id,
    })
    .from(issues)
    .where(and(isVisibleIssue(membership), eq(issues.number, number)));
  const [issue] = row ? await findIssues({ member: membership, viewerId, ids: [row.id], now }) : [];

  if (!issue) {
    return answerText(`There is no issue ${number}.`);
  }

  const { entries, files } = await findIssueActivity({
    member: membership,
    issueId: issue.id,
    timeZone: issue.timeZone,
    // What a deleted or edited comment said is for people who ask for it, one at a time.
    canErase: false,
    viewerId,
  });
  const shown = entries.filter(({ deletedBy }) => deletedBy === null);

  return {
    ...answerText(
      describeIssue(issue),
      issue.description && `\nDescription:\n${issue.description}`,
      files.length > 0 && "\nFiles:",
      ...files.map(({ id, name, isPhoto, isBid }) =>
        joinLines([
          `- ${name}${isPhoto ? " (photo)" : ""}${isBid ? " (bid)" : ""}, file id: ${id}`,
          `  ${toLink(formatFilePath(id))}`,
        ]),
      ),
      `\nComments and history, the latest first: ${describePage({
        page,
        perPage: PER_PAGE,
        total: shown.length,
      })}`,
      ...shown.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((entry) => {
        const at = formatMoment(entry.at, issue.timeZone);

        if (entry.kind !== "comment") {
          return `\n${at}: ${hideEmails(entry.text)}`;
        }

        const names = entry.files.map(({ name }) => name).join(", ");

        return joinLines([
          `\n${at}, ${toName(entry.by)}${entry.byVendor ? ` (${entry.byVendor})` : ""} wrote:`,
          entry.text,
          names && `(with ${names})`,
        ]);
      }),
    ),
    thing: { type: "issue", id: issue.id },
  };
};
