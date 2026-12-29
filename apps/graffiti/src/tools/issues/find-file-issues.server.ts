import { and, desc, eq, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import { issueFiles, issues, projects } from "../../../db/schema/index";
import type { ActiveMembership } from "../../server/team/get-active-team";
import { isVisibleIssue } from "./visible-issues.server";
import { isVisibleProject } from "./visible-projects.server";

/**
 * The issues each file is on that the member may see, the newest first, by the file's id. Each has its project, or null
 * when it's in none or in one the member may not see.
 */
export const findFileIssues = async (member: ActiveMembership, fileIds: ReadonlyArray<string>) => {
  const rows = await db
    .select({
      fileId: issueFiles.fileId,
      number: issues.number,
      title: issues.title,
      project: {
        id: projects.id,
        name: projects.name,
      },
    })
    .from(issueFiles)
    .innerJoin(issues, eq(issues.id, issueFiles.issueId))
    .leftJoin(projects, and(eq(projects.id, issues.projectId), isVisibleProject(member)))
    .where(and(isVisibleIssue(member), inArray(issueFiles.fileId, [...fileIds])))
    .orderBy(desc(issues.number));

  const issuesOf = new Map<string, Array<Omit<(typeof rows)[number], "fileId">>>();

  for (const { fileId, ...issue } of rows) {
    issuesOf.set(fileId, [...(issuesOf.get(fileId) ?? []), issue]);
  }

  return issuesOf;
};
