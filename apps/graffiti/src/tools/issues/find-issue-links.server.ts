import { and, eq, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import { issues } from "../../../db/schema/index";
import { formatIssuePath } from "./paths";

/** Where each issue opens, by id. */
export const findIssueLinks = async (teamId: number, ids: ReadonlyArray<string>) => {
  const rows = await db
    .select({
      id: issues.id,
      number: issues.number,
    })
    .from(issues)
    .where(and(eq(issues.teamId, teamId), inArray(issues.id, [...ids])));

  return new Map(rows.map(({ id, number }) => [id, formatIssuePath(number)]));
};
