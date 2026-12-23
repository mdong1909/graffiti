import { z } from "zod";

import type {
  GitChangeDetails,
  GitChangeRequest,
  GitChangeState,
  GitPerson,
  GitReviewState,
} from "./change.ts";
import { gitlabCheckState } from "./checks.ts";

/**
 * GitLab's merge requests read into the shared change shape. The package holds the GraphQL
 * fragments, the schemas that parse GitLab's answers, and the mapping; each app runs the queries
 * with its own credentials (Graffiti as the viewer, Bastion with a project's token), wraps the
 * fragments in the query it needs, and passes its GitLab origin.
 */

/** The fields every merge request reads but its details, as one GraphQL fragment. */
export const GITLAB_MERGE_REQUEST_FIELDS = `
  iid title webUrl state draft createdAt updatedAt mergedAt sourceBranch targetBranch
  userNotesCount
  project { fullPath name }
  author { username name bot }
  headPipeline { id status path }
  approvedBy { nodes { username name bot } }
  reviewers { nodes { username name bot mergeRequestInteraction { reviewState approved } } }
`;

/** A merge request's details (`GitChangeDetails`), as one GraphQL fragment. */
export const GITLAB_MERGE_REQUEST_DETAIL_FIELDS = `
  approved approvalsLeft
  diffStatsSummary { additions deletions fileCount }
`;

/** A GraphQL connection's `nodes`, without the nulls GitLab puts in place of ones it can't read. */
export function gitlabNodes<T extends z.ZodType>(item: T) {
  return z
    .object({ nodes: z.array(item.nullable()) })
    .transform((value) =>
      value.nodes.filter((node): node is NonNullable<typeof node> => node !== null),
    );
}

const personSchema = z.object({
  username: z.string(),
  name: z.string(),
  bot: z.boolean().nullish(),
});

/** A merge request as the fragments read it; details are present only when asked for. */
export const gitlabMergeRequestSchema = z.object({
  iid: z.string(),
  title: z.string(),
  webUrl: z.string().nullish(),
  state: z.string(),
  draft: z.boolean().nullish(),
  createdAt: z.string(),
  updatedAt: z.string(),
  mergedAt: z.string().nullish(),
  sourceBranch: z.string(),
  targetBranch: z.string(),
  userNotesCount: z.number().nullish(),
  approved: z.boolean().nullish(),
  approvalsLeft: z.number().nullish(),
  project: z.object({ fullPath: z.string(), name: z.string() }),
  author: personSchema.nullish(),
  headPipeline: z
    .object({ id: z.string(), status: z.string(), path: z.string().nullish() })
    .nullish(),
  approvedBy: gitlabNodes(personSchema).nullish(),
  reviewers: gitlabNodes(
    personSchema.extend({
      mergeRequestInteraction: z
        .object({ reviewState: z.string().nullish(), approved: z.boolean().nullish() })
        .nullish(),
    }),
  ).nullish(),
  diffStatsSummary: z
    .object({ additions: z.number(), deletions: z.number(), fileCount: z.number() })
    .nullish(),
});

export type GitLabMergeRequestNode = z.infer<typeof gitlabMergeRequestSchema>;

/** GitLab's global IDs (`gid://gitlab/Ci::Pipeline/123`) as their number. */
export function gitlabGlobalIdNumber(id: string): string {
  return id.slice(id.lastIndexOf("/") + 1);
}

/** A merge request, without its details, on the GitLab at `origin`. */
export function gitlabChangeRequest(
  node: GitLabMergeRequestNode,
  origin: string,
): GitChangeRequest {
  const path = node.project.fullPath;
  const number = Number(node.iid);
  const pipeline = node.headPipeline;
  return {
    ref: { repository: { host: "gitlab", path }, number },
    repositoryName: node.project.name,
    title: node.title,
    url: node.webUrl ?? `${origin}/${path}/-/merge_requests/${number}`,
    state: changeState(node.state),
    draft: node.draft ?? false,
    author: node.author ? person(node.author) : null,
    createdAt: time(node.createdAt) ?? 0,
    updatedAt: time(node.updatedAt) ?? 0,
    mergedAt: time(node.mergedAt),
    sourceBranch: node.sourceBranch,
    targetBranch: node.targetBranch,
    checks: pipeline
      ? {
          id: gitlabGlobalIdNumber(pipeline.id),
          state: gitlabCheckState(pipeline.status),
          url: pipeline.path ? new URL(pipeline.path, origin).toString() : null,
        }
      : null,
    approvedBy: (node.approvedBy ?? []).map(person),
    reviewers: (node.reviewers ?? []).map((reviewer) => ({
      ...person(reviewer),
      state: reviewState(reviewer.mergeRequestInteraction),
    })),
    comments: node.userNotesCount ?? 0,
  };
}

/** A merge request's details, as `GITLAB_MERGE_REQUEST_DETAIL_FIELDS` reads them. */
export function gitlabChangeDetails(
  node: Pick<GitLabMergeRequestNode, "approved" | "approvalsLeft" | "diffStatsSummary">,
): GitChangeDetails {
  const diff = node.diffStatsSummary;
  return {
    approved: node.approved ?? false,
    approvalsLeft: node.approvalsLeft ?? null,
    diff: diff
      ? { additions: diff.additions, deletions: diff.deletions, files: diff.fileCount }
      : null,
  };
}

function person(value: z.infer<typeof personSchema>): GitPerson {
  return value.bot
    ? { username: value.username, name: value.name, bot: true }
    : { username: value.username, name: value.name };
}

function reviewState(
  interaction:
    | { reviewState?: string | null | undefined; approved?: boolean | null | undefined }
    | null
    | undefined,
): GitReviewState {
  if (interaction?.approved) {
    return "approved";
  }
  switch (interaction?.reviewState) {
    case "APPROVED":
      return "approved";
    case "REQUESTED_CHANGES":
      return "requestedChanges";
    case "REVIEWED":
      return "reviewed";
    default:
      // UNREVIEWED, UNAPPROVED (approval was taken back), REVIEW_STARTED.
      return "waiting";
  }
}

function changeState(state: string): GitChangeState {
  if (state === "merged") {
    return "merged";
  }
  return state === "opened" ? "open" : "closed";
}

function time(value: string | null | undefined): number | null {
  const at = value ? Date.parse(value) : Number.NaN;
  return Number.isNaN(at) ? null : at;
}
