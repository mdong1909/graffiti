import { and, desc, eq, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import { issueFiles, issues } from "../../../db/schema/index";
import type { ActiveMembership } from "../../server/team/get-active-team";
import { isVisibleIssue } from "./visible-issues.server";

/** The issues each file is on that the member may see, the newest first, by the file's id. */
export const findFileIssues = async (member: ActiveMembership, fileIds: ReadonlyArray<string>) => {
  const rows = await db
    .select({
      fileId: issueFiles.fileId,
      number: issues.number,
      title: issues.title,
    })
    .from(issueFiles)
    .innerJoin(issues, eq(issues.id, issueFiles.issueId))
    .where(and(isVisibleIssue(member), inArray(issueFiles.fileId, [...fileIds])))
    .orderBy(desc(issues.number));

  const issuesOf = new Map<string, Array<{ number: number; title: string }>>();

  for (const { fileId, number, title } of rows) {
    issuesOf.set(fileId, [...(issuesOf.get(fileId) ?? []), { number, title }]);
  }

  return issuesOf;
};
