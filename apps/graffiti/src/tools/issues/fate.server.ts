import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import { db } from "../../../db/client";
import type { FateContext } from "../../server/fate/context";
import { fateType } from "../../server/fate/define";
import type { ActiveMembership } from "../../server/team/get-active-team";
import { findCategories } from "../files/categories.server";
import { findContractorVendors } from "../vendors/contractor-vendors.server";
import { findVendorChoices } from "../vendors/find-or-create-vendor.server";
import { findIssueActivity } from "./find-issue-activity.server";
import type { IssueActivity } from "./find-issue-activity.server";
import { findIssueMembers } from "./find-issue-members.server";
import type { IssueMember } from "./find-issue-members.server";
import { findIssues, findTeamIssues } from "./find-issues.server";
import type { IssueDetails } from "./find-issues.server";
import { findProjects } from "./find-projects.server";
import type { ProjectDetails } from "./find-projects.server";

type IssueRecord = Omit<IssueDetails, "timeZone"> & {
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
  projectId: true,
  sharedWith: true,
  vendors: true,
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
  categories: Array<{ id: string; name: string; aliases: Array<string> }>;
  /** The vendors there are to pick from. */
  vendorNames: Array<string>;
  /** The ones an issue can be shared with, whose people have access. */
  contractorVendors: Array<{ id: string; name: string }>;
  /** The ones the viewer may see, the newest first. */
  projects: Array<ProjectDetails>;
};

export const issuesPageDataView = dataView<IssuesPageRecord>("IssuesPage")({
  id: true,
  issues: list(issueDataView),
  members: true,
  categories: true,
  vendorNames: true,
  contractorVendors: true,
  projects: true,
});

export type IssuesPage = Entity<typeof issuesPageDataView, "IssuesPage", { issues: Array<Issue> }>;

type FindRecordsOptions = {
  ids?: ReadonlyArray<string>;
  withActivity: boolean;
};

/** What the open issue asks for as it refreshes. */
const ACTIVITY_FIELDS: ReadonlySet<string> = new Set(["id", "updatedAt", "isUnread", "activity"]);

/** The same activity as `findIssueRecords` finds, without the queries only the rest of an issue needs. */
const findActivityRecords = async (
  ctx: FateContext,
  ids: ReadonlyArray<string>,
): Promise<Array<Pick<IssueRecord, "id" | "updatedAt" | "isUnread" | "activity">>> => {
  const membership = await ctx.getMembership();

  if (!ctx.viewer || !membership) {
    return [];
  }

  const viewerId = ctx.viewer.id;
  const found = await findTeamIssues({
    member: membership,
    viewerId,
    ids,
  });

  return await Promise.all(
    found.map(async ({ id, updatedAt, isUnread, timeZone }) => ({
      id,
      updatedAt,
      isUnread,
      activity: await findActivity(membership, { issueId: id, viewerId, timeZone }),
    })),
  );
};

export const findIssueRecords = async (
  ctx: FateContext,
  { ids, withActivity }: FindRecordsOptions,
): Promise<Array<IssueRecord>> => {
  const membership = await ctx.getMembership();

  if (!ctx.viewer || !membership) {
    return [];
  }

  const viewerId = ctx.viewer.id;
  const found = await findIssues({
    member: membership,
    viewerId,
    ids,
    now: new Date(),
  });

  return await Promise.all(
    found.map(async ({ timeZone, ...issue }) => ({
      ...issue,
      activity: withActivity
        ? await findActivity(membership, { issueId: issue.id, viewerId, timeZone })
        : null,
    })),
  );
};

const findActivity = async (
  membership: ActiveMembership,
  { issueId, viewerId, timeZone }: { issueId: string; viewerId: number; timeZone: string },
) =>
  await findIssueActivity({
    member: membership,
    issueId,
    timeZone,
    canErase: hasPermission(membership, "issues.erase"),
    viewer: {
      id: viewerId,
      canSend: hasPermission(membership, "esignature.send"),
    },
  });

export const issueType = fateType<IssueRecord>({
  view: issueDataView,
  byIds: async ({ ctx, ids, plan }) => {
    const withActivity = plan.selectedPaths.has("activity");

    if (withActivity && [...plan.selectedPaths].every((path) => ACTIVITY_FIELDS.has(path))) {
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- fate reads only the selected fields, and these are all of them.
      return (await findActivityRecords(ctx, ids)) as Array<IssueRecord>;
    }

    return await findIssueRecords(ctx, {
      ids,
      withActivity,
    });
  },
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

  const { estateId } = membership;

  // The rest is the estate's people, tags and vendors, for whoever may change those on an issue.
  if (!hasPermission(membership, "issues.view")) {
    return {
      id: String(estateId),
      issues: await findIssueRecords(ctx, { withActivity: false }),
      members: [],
      categories: [],
      vendorNames: [],
      contractorVendors: [],
      projects: await findProjects(membership),
    };
  }

  const [issues, members, categories, vendorChoices, contractorVendors, projects] =
    await Promise.all([
      findIssueRecords(ctx, { withActivity: false }),
      findIssueMembers(estateId),
      findCategories(estateId),
      findVendorChoices(estateId),
      findContractorVendors(db, estateId),
      findProjects(membership),
    ]);

  return {
    id: String(estateId),
    issues,
    members,
    categories: categories.map(({ id, name, aliases }) => ({ id, name, aliases })),
    vendorNames: vendorChoices.map(({ name }) => name),
    contractorVendors,
    projects,
  };
};

/** Every issue the viewer may see at once: an estate has few enough to filter and sort in the browser. */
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

      return membership ? String(membership.estateId) : null;
    },
  },
});

export default [issueType, issuesPageType];
