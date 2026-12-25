import { definePageRequests } from "@graffiti/shared/fate/pageRequests.ts";
import { view } from "react-fate";

import type { Issue, IssuesPage } from "../../server/fate/server";

/** An issue in the list. */
export const IssueRowView = view<Issue>()({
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
});

/** With what was said and done. What a write answers with, so the list and the open issue both follow it. */
export const IssueView = view<Issue>()({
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

export const IssueListView = {
  items: {
    node: IssueRowView,
  },
} as const;

export const IssuesPageView = view<IssuesPage>()({
  id: true,
  issues: IssueListView,
  members: true,
  categories: true,
});

export const issuesRequest = () =>
  ({
    issues: {
      view: IssuesPageView,
    },
  }) as const;

export const issueRequest = (id: string) =>
  ({
    issue: {
      args: {
        id,
      },
      view: IssueView,
    },
  }) as const;

export const issuesPageRequests = definePageRequests(() => ({
  issues: issuesRequest(),
}));

export type IssueRow = Pick<Issue, Exclude<keyof Issue, "__typename" | "activity">>;
export type IssueActivityRow = NonNullable<Issue["activity"]>;
export type IssueEntryRow = IssueActivityRow["entries"][number];
export type IssueFileRow = IssueActivityRow["files"][number];
export type IssueMemberRow = IssuesPage["members"][number];
