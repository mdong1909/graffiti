import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import type { FateContext } from "../../server/fate/context";
import { fateType } from "../../server/fate/define";
import { getEstateTimeZone } from "../../server/team/get-estate-time-zone";
import { findCategories } from "../files/categories.server";
import { findIssueActivity } from "./find-issue-activity.server";
import type { IssueActivity } from "./find-issue-activity.server";
import { findIssueMembers } from "./find-issue-members.server";
import type { IssueMember } from "./find-issue-members.server";
import { findIssues } from "./find-issues.server";
import type { IssueDetails } from "./find-issues.server";

type IssueRecord = IssueDetails & {
  /** What was said and done, and the files. Loaded only when selected; null in a list. */
  activity: IssueActivity | null;
};

/** Times are in ms since the epoch, and days are `YYYY-MM-DD` in the estate's time zone. */
export const issueDataView = dataView<IssueRecord>("Issue")({
  id: true,
  number: true,
  title: true,
  description: true,
  status: true,
  ownerId: true,
  ownerName: true,
  dueOn: true,
  isOverdue: true,
  quietDays: true,
  updatedAt: true,
  isUnread: true,
  categories: true,
  followers: true,
  news: true,
  activity: true,
});

export type Issue = Entity<typeof issueDataView, "Issue">;

type IssuesPageRecord = {
  /** The team's id. */
  id: string;
  issues: Array<IssueRecord>;
  /** Who an issue can be given to. */
  members: Array<IssueMember>;
  /** What an issue can be about, from the estate's own list. */
  categories: Array<{ id: string; name: string }>;
};

export const issuesPageDataView = dataView<IssuesPageRecord>("IssuesPage")({
  id: true,
  issues: list(issueDataView),
  members: true,
  categories: true,
});

export type IssuesPage = Entity<typeof issuesPageDataView, "IssuesPage", { issues: Array<Issue> }>;

type FindRecordsOptions = {
  ids?: ReadonlyArray<string>;
  withActivity: boolean;
};

export const findIssueRecords = async (
  ctx: FateContext,
  { ids, withActivity }: FindRecordsOptions,
): Promise<Array<IssueRecord>> => {
  const membership = await ctx.getMembership();

  if (!ctx.viewer || !membership) {
    return [];
  }

  const { teamId } = membership;
  const viewerId = ctx.viewer.id;
  const askedTimeZone = getEstateTimeZone(teamId);
  const [found, timeZone] = await Promise.all([
    findIssues({
      teamId,
      viewerId,
      ids,
      timeZone: askedTimeZone,
      now: new Date(),
    }),
    askedTimeZone,
  ]);

  return await Promise.all(
    found.map(async (issue) => ({
      ...issue,
      activity: withActivity
        ? await findIssueActivity({
            teamId,
            issueId: issue.id,
            timeZone,
            canErase: hasPermission(membership, "issues.erase"),
            viewer: {
              id: viewerId,
              canSend: hasPermission(membership, "esignature.send"),
            },
          })
        : null,
    })),
  );
};

export const issueType = fateType<IssueRecord>({
  view: issueDataView,
  byIds: async ({ ctx, ids, plan }) =>
    await findIssueRecords(ctx, {
      ids,
      withActivity: plan.selectedPaths.has("activity"),
    }),
  root: {
    name: "issue",
    id: (_ctx, args) => (typeof args?.id === "string" ? args.id : null),
  },
});

export const findIssuesPageRecord = async (ctx: FateContext): Promise<IssuesPageRecord | null> => {
  const membership = await ctx.getMembership();

  if (!membership) {
    return null;
  }

  const { teamId } = membership;
  const [issues, members, categories] = await Promise.all([
    findIssueRecords(ctx, { withActivity: false }),
    findIssueMembers(teamId),
    findCategories(teamId),
  ]);

  return {
    id: String(teamId),
    issues,
    members,
    categories: categories.map(({ id, name }) => ({ id, name })),
  };
};

/** Every issue of the viewer's team at once: an estate has few enough to filter and sort in the browser. */
export const issuesPageType = fateType<IssuesPageRecord>({
  view: issuesPageDataView,
  byIds: async ({ ctx, ids }) => {
    const record = await findIssuesPageRecord(ctx);

    return record && ids.includes(record.id) ? [record] : [];
  },
  root: {
    name: "issues",
    id: async (ctx) => {
      const membership = await ctx.getMembership();

      return membership ? String(membership.teamId) : null;
    },
  },
});

export default [issueType, issuesPageType];
