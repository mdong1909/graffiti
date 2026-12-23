// @ts-nocheck -- it reads records, and there is no server to type them yet

import { definePageRequests } from "@graffiti/shared/fate/pageRequests.ts";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { view } from "react-fate";

import { PersonAvatarView, PersonNameView } from "../../client/identity/views.ts";
import { toolNotificationsRequest } from "../../client/notificationViews.ts";
import type { JiraHome, JiraIssue, JiraList, Viewer } from "../../records.ts";
import type { IssueListName } from "./jql.ts";

/**
 * Someone an issue names (its assignee, its reporter, who commented last), for `PersonName` and
 * `PersonAvatar`, with the id and name a team's lanes group and sort by.
 */
const issuePerson = { ...PersonAvatarView, ...PersonNameView, id: true, name: true } as const;

/** The fields a row reads, shared as plain fields: spreading a view in would mask them. */
const rowFields = {
  id: true,
  key: true,
  title: true,
  status: true,
  state: true,
  type: true,
  priority: true,
  assignee: issuePerson,
  reporter: issuePerson,
  project: true,
  createdAt: true,
  updatedAt: true,
  resolvedAt: true,
  due: true,
  commentTotal: true,
  latestCommentAuthor: issuePerson,
  latestCommentAt: true,
  blockedBy: true,
  url: true,
} as const;

/** What a row in a list shows. */
export const JiraIssueRowView = view<JiraIssue>()(rowFields);

/** What a ticket's tile shows, beside people's and teams' in the homepage's Recent. */
export const JiraIssueTileView = view<JiraIssue>()({
  id: true,
  key: true,
  title: true,
  status: true,
  type: true,
});

export const JiraIssueTileListView = { items: { node: JiraIssueTileView } };

/** A list or search: its issues as rows, how many match, and what it searched. */
export const JiraListView = view<JiraList>()({
  id: true,
  issues: { items: { node: JiraIssueRowView } },
  total: true,
  jql: true,
  error: true,
  unreachable: true,
  team: true,
});

/** What an issue's page shows beyond its row, as plain fields. */
const pageFields = {
  ...rowFields,
  description: true,
  labels: true,
  components: true,
  fixVersions: true,
  resolution: true,
  sprint: true,
  parent: true,
  subtasks: true,
  links: true,
  watchers: true,
  watching: true,
  comments: {
    items: {
      node: {
        id: true,
        author: { ...PersonAvatarView, ...PersonNameView },
        body: true,
        createdAt: true,
        editedAt: true,
      },
    },
  },
  history: {
    items: {
      node: {
        id: true,
        at: true,
        author: { ...PersonAvatarView, ...PersonNameView },
        from: true,
        to: true,
        state: true,
      },
    },
  },
} as const;

/** What acting on an issue reads: what Jira lets the viewer do to it now. */
const actionFields = {
  id: true,
  key: true,
  status: true,
  state: true,
  assignee: issuePerson,
  watching: true,
  url: true,
  transitions: true,
  permissions: true,
} as const;

/** Everything an issue's page shows. */
export const JiraIssuePageView = view<JiraIssue>()(pageFields);

/** What the viewer can do to an issue now: its transitions and their permissions. */
export const JiraIssueActionsView = view<JiraIssue>()(actionFields);

/**
 * What a write to an issue reads back: the page and the actions, so both show the change at
 * once, wherever the write was made.
 */
export const JiraIssueChangeView = view<JiraIssue>()({ ...pageFields, ...actionFields });

/** The tool home's own record: saved filters and whether Graffiti can write for the viewer. */
export const JiraHomeView = view<JiraHome>()({
  id: true,
  filters: true,
  canWrite: true,
});

/** The viewer's sprint, the same as the homepage's Your sprint reads. */
export const JiraSprintView = view<Viewer>()({
  id: true,
  sprint: true,
});

/** One list or search, by its id (`assigned`, `words:…`, `jql:…`, `filter:<id>`). */
export function jiraListRequest(id: IssueListName | `${"words" | "jql" | "filter"}:${string}`) {
  return { jiraList: { id, view: JiraListView } } as const;
}

/** The request an issue's page reads. */
export function jiraIssueRequest(key: string) {
  return { jiraIssue: { id: key, view: JiraIssuePageView } } as const;
}

/** Everything an issue's page reads, for its loader and the prefetch on links to it. */
export const jiraIssuePageRequests = definePageRequests((key: string) => ({
  issue: jiraIssueRequest(key),
}));

/** What the issue's actions read, beside its page: transitions and permissions. */
export function jiraIssueActionsRequest(key: string) {
  return { jiraIssue: { id: key, view: JiraIssueActionsView } } as const;
}

export const jiraHomeRequest = { jiraHome: { id: "home", view: JiraHomeView } } as const;

export const jiraSprintRequest = { viewer: { view: JiraSprintView } } as const;

/**
 * Everything Tickets reads, for its loader and the prefetch on links to it: what's new for the
 * viewer, what needs them, the sprint, and the team's. The rest loads after.
 */
export const ticketsPageRequests = definePageRequests(() => ({
  notifications: toolNotificationsRequest("tickets"),
  yours: jiraListRequest("yours"),
  sprint: jiraSprintRequest,
  team: jiraListRequest("team"),
}));

/** Your team's open tickets, as the homepage's Your team's tickets reads them. */
export const teamTicketsRequest = jiraListRequest("team");
