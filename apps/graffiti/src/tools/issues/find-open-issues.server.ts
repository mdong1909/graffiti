import { IssueStatus } from "@graffiti/shared/records/enums.ts";
import { and, desc, eq, ne, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import { issues } from "../../../db/schema/index";
import { getEstateTimeZone } from "../../server/team/get-estate-time-zone";
import { getDay } from "../files/file-status";
import { isOverdue } from "./quiet";

type FindOpenIssuesOptions = {
  teamId: number;
  ownerId: number;
  now: Date;
};

/** The unfinished issues someone has, the first due first and those with no due date last. */
export const findOpenIssues = async ({ teamId, ownerId, now }: FindOpenIssuesOptions) => {
  const [rows, timeZone] = await Promise.all([
    db
      .select({
        id: issues.id,
        number: issues.number,
        title: issues.title,
        status: issues.status,
        dueOn: issues.dueOn,
      })
      .from(issues)
      .where(
        and(
          eq(issues.teamId, teamId),
          eq(issues.ownerId, ownerId),
          ne(issues.status, IssueStatus.DONE),
        ),
      )
      .orderBy(sql`${issues.dueOn} asc nulls last`, desc(issues.number)),
    getEstateTimeZone(teamId),
  ]);
  const today = getDay(now, timeZone);

  return rows.map((issue) => ({
    ...issue,
    isOverdue: isOverdue(issue, today),
  }));
};

export type OpenIssue = Awaited<ReturnType<typeof findOpenIssues>>[number];
