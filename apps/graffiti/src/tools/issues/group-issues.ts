import { IssueStatus } from "@graffiti/shared/records/enums.ts";

import type { IssueRow } from "./views";

type Groupable = Pick<IssueRow, "status" | "quietDays" | "updatedAt">;

/** The list's parts, in its order. The longest quiet is first, then the latest updated. */
export const groupIssues = <Issue extends Groupable>(issues: ReadonlyArray<Issue>) => {
  const latestFirst = issues.toSorted((a, b) => b.updatedAt - a.updatedAt);
  const unfinished = latestFirst.filter(({ status }) => status !== IssueStatus.DONE);

  return {
    quiet: unfinished.filter(({ quietDays }) => quietDays !== null).toReversed(),
    open: unfinished.filter(({ quietDays }) => quietDays === null),
    done: latestFirst.filter(({ status }) => status === IssueStatus.DONE),
  };
};
