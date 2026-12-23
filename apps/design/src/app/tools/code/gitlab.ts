import { gitlabCheckState } from "@graffiti/shared/git/checks.ts";
import type { CiCheckState } from "@graffiti/shared/git/checks.ts";
import { gitlabChangeDetails, gitlabChangeRequest } from "@graffiti/shared/git/gitlab.ts";
import type { GitLabMergeRequestNode } from "@graffiti/shared/git/gitlab.ts";
import {
  isRepositoryPath,
  recognizeChange,
  recognizeRepository,
} from "@graffiti/shared/git/repository.ts";
import { editSize } from "@graffiti/shared/markdown/patches.ts";
import { fbs } from "fbtee";
import { z } from "zod";

import type { PersonLike, PersonRef } from "../../client/identity/person.ts";
import { ORIGINS } from "../../shared/origins.ts";
import { APPROVED, CLOSED, DRAFT, MERGED } from "./copy.ts";

/**
 * GitLab's merge requests, pipelines, and projects as Graffiti reads them: ids, the addresses
 * people paste, and GitLab's GraphQL and REST answers turned into plain records. No I/O here;
 * `gitlab.server.ts` fetches, and the tests feed these GitLab's documented payloads.
 */

// --- Ids and addresses ------------------------------------------------------------------------

/** A project's full path: groups and the project, `acme/web/graffiti`. */
export function isProjectPath(value: string): boolean {
  return isRepositoryPath("gitlab", value);
}

/** A repository's record id: `gitlab:acme/web/graffiti`. */
export function repositoryId(path: string): string {
  return `gitlab:${path}`;
}

/** A merge request's record id: `gitlab:acme/web/graffiti!12`. */
export function mergeRequestId(path: string, iid: number): string {
  return `gitlab:${path}!${iid}`;
}

export type MergeRequestKey = { path: string; iid: number };

/** The project path in a repository id, or null when it isn't one. */
export function parseRepositoryId(id: string): string | null {
  const path = id.startsWith("gitlab:") ? id.slice("gitlab:".length) : null;
  return path && isProjectPath(path) ? path : null;
}

/** The project and number in a merge request id, or null when it isn't one. */
export function parseMergeRequestId(id: string): MergeRequestKey | null {
  return id.startsWith("gitlab:") ? parseMergeRequestRef(id.slice("gitlab:".length)) : null;
}

/** `group/project!12`, as GitLab writes a merge request in prose. */
export function parseMergeRequestRef(value: string): MergeRequestKey | null {
  const match = /^([\w./-]+)!(\d+)$/u.exec(value.trim());
  if (!match?.[1] || !match[2] || !isProjectPath(match[1])) {
    return null;
  }
  return { path: match[1], iid: Number(match[2]) };
}

/** `group/project!12` for a merge request. */
export function mergeRequestRef({ path, iid }: MergeRequestKey): string {
  return `${path}!${iid}`;
}

/** Where Graffiti shows a repository: `/code/<path>`, GitLab's own path under `/code`. */
export function repositoryHref(path: string): string {
  return `/code/${path}`;
}

/** Where Graffiti shows a merge request, GitLab's own path under `/code`. */
export function mergeRequestHref({ path, iid }: MergeRequestKey): string {
  return `/code/${path}/-/merge_requests/${iid}`;
}

export function gitLabProjectUrl(path: string): string {
  return `${ORIGINS.gitlab}/${path}`;
}

export function gitLabMergeRequestUrl({ path, iid }: MergeRequestKey): string {
  return `${ORIGINS.gitlab}/${path}/-/merge_requests/${iid}`;
}

/** What a `/code/...` path or a pasted GitLab address points at. */
export type CodeTarget =
  | { kind: "repository"; path: string }
  | { kind: "mergeRequest"; path: string; iid: number };

/**
 * Reads the part of an address after `/code/` (or after GitLab's host): a project's path, or a
 * merge request under it (`<path>/-/merge_requests/<iid>`, with anything after it, like `/diffs`).
 * Other pages of a project (`/-/tree/main`) read as the project.
 */
export function parseCodePath(rest: string): CodeTarget | null {
  let path = rest;
  while (path.startsWith("/")) {
    path = path.slice(1);
  }
  return codeTarget(`${ORIGINS.gitlab}/${path}`);
}

/**
 * What someone pasted or typed into cfi: a GitLab or Graffiti address, `group/project!12`, or a
 * project path. Graffiti's own origin isn't known here, so any address whose path starts `/code/`
 * counts as Graffiti's.
 */
export function parseCodeInput(input: string): CodeTarget | null {
  const value = input.trim();
  const ref = parseMergeRequestRef(value);
  if (ref) {
    return { kind: "mergeRequest", ...ref };
  }
  if (value.startsWith("https://") || value.startsWith("http://")) {
    if (!URL.canParse(value)) {
      return null;
    }
    const url = new URL(value);
    if (url.origin === ORIGINS.gitlab) {
      return codeTarget(value);
    }
    return url.pathname.startsWith("/code/")
      ? parseCodePath(url.pathname.slice("/code/".length))
      : null;
  }
  return parseCodePath(value);
}

/** What a GitLab address names, read by the shared recognizer. */
function codeTarget(address: string): CodeTarget | null {
  const origins = { gitlab: ORIGINS.gitlab };
  const change = recognizeChange(address, origins);
  if (change) {
    return { kind: "mergeRequest", path: change.repository.path, iid: change.number };
  }
  const repository = recognizeRepository(address, origins);
  return repository ? { kind: "repository", path: repository.path } : null;
}

// --- Records ------------------------------------------------------------------------------------

/** One of the Code home's lists, as fate gives it. */
export type CodeList<T> = {
  /** False until they connect GitLab; the list is empty. */
  connected: boolean;
  /** True when GitLab couldn't be read; the list is empty. */
  failed: boolean;
  items: Array<T>;
};

/** Someone on GitLab. Usernames match Cloudflare's, so Graffiti links them to profiles. */
export type GitLabPerson = {
  username: string;
  name: string;
  /** A bot or service account, which has no person or photo behind it. */
  bot?: boolean;
};

/**
 * Someone on a merge request as the browser reads them (a `MergeRequestParticipant`): GitLab's
 * username, name, and bot flag, and their `Person`, null for a bot.
 */
export type MergeRequestPersonRef = GitLabPerson & { person: PersonRef | null };

/** How someone figures on a merge request: who opened it, approved it, or was asked to review it. */
export type MergeRequestRole = "author" | "approver" | "reviewer";

/** The fate id of someone on a merge request, `<merge request id>:<role>:<username>`. */
export function mergeRequestParticipantId(
  mergeRequest: string,
  role: MergeRequestRole,
  username: string,
): string {
  return `${mergeRequest}:${role}:${username}`;
}

/** Who `PersonName` and `PersonAvatar` draw for someone on a merge request: a bot by name alone. */
export function mergeRequestPersonShown(person: MergeRequestPersonRef): PersonRef | PersonLike {
  return person.person ?? { name: person.name, email: null, hasPhoto: false };
}

export type PipelineSummary = {
  /** GitLab's global id, as a string. */
  id: string;
  state: CiCheckState;
  url: string | null;
};

/** How one reviewer stands on a merge request. */
export type ReviewState = "approved" | "requestedChanges" | "reviewed" | "waiting";

export type MergeRequestState = "opened" | "merged" | "closed";

/**
 * A merge request as a row shows it, with its details (`MergeRequestDetails`). Lists read it
 * without them first (`MergeRequestSummary`), since they cost GitLab the most.
 */
export type GitLabMergeRequest<Person extends GitLabPerson = GitLabPerson> = {
  /** `gitlab:<path>!<iid>`. */
  id: string;
  path: string;
  iid: number;
  projectName: string;
  title: string;
  url: string;
  state: MergeRequestState;
  draft: boolean;
  author: Person | null;
  /** Milliseconds since the epoch. */
  createdAt: number;
  updatedAt: number;
  mergedAt: number | null;
  sourceBranch: string;
  targetBranch: string;
  pipeline: PipelineSummary | null;
  approved: boolean;
  /** Approvals still needed, when the project requires some. */
  approvalsLeft: number | null;
  approvedBy: Array<Person>;
  reviewers: Array<Person & { state: ReviewState }>;
  comments: number;
  diff: { additions: number; deletions: number; files: number } | null;
  /**
   * Its repository's main language, read for the home's lists (`withLanguages`); left out where
   * nothing reads it, like a merge request's own page.
   */
  language?: RepositoryLanguage | null | undefined;
};

/**
 * What GitLab takes longest to work out about a merge request: whether its approval rules are
 * met, and its size. About a third of a second each, one merge request after another within a
 * query, so a list reads them apart, a request per merge request (`merge-request-lists.ts`).
 */
export type MergeRequestDetails = Pick<GitLabMergeRequest, "approved" | "approvalsLeft" | "diff">;

/** A merge request as a list reads it first, before its details. */
export type MergeRequestSummary<Person extends GitLabPerson = GitLabPerson> = Omit<
  GitLabMergeRequest<Person>,
  keyof MergeRequestDetails
>;

/** A merge request's row as the browser reads it, before its details. */
export type MergeRequestRowData = MergeRequestSummary<MergeRequestPersonRef>;

/** A merge request's row as the browser reads it, with its details. */
export type DetailedMergeRequestRow = GitLabMergeRequest<MergeRequestPersonRef>;

/** Details by merge request id; one GitLab couldn't read is left out. */
export type MergeRequestDetailsById = Record<string, MergeRequestDetails>;

/** A project as a row shows it. */
export type RepositoryRow = {
  /** `gitlab:<path>`. */
  id: string;
  path: string;
  name: string;
  /** Its group's path, `acme/web`. */
  namespace: string;
  description: string | null;
  url: string;
  lastActivityAt: number | null;
  stars: number;
  /** Its main language, by share of the code, once details are read. */
  language: RepositoryLanguage | null;
  /** Open merge requests, once details are read. */
  openMergeRequestCount: number | null;
  /** The latest pipeline on its default branch, once details are read. */
  pipeline: CiCheckState | null;
  /**
   * Commits on its default branch each day, oldest first and today last (`commitsPerDay`), once
   * read; null until then.
   */
  activity: Array<number> | null;
};

export type RepositoryLanguage = { name: string; color: string | null };

// --- GraphQL ------------------------------------------------------------------------------------

function time(value: string | null | undefined): number | null {
  const at = value ? Date.parse(value) : Number.NaN;
  return Number.isNaN(at) ? null : at;
}

/** A merge request with its details, for a page that reads one at a time. */
export function toMergeRequestRow(node: GitLabMergeRequestNode): GitLabMergeRequest {
  return { ...toMergeRequestSummary(node), ...toMergeRequestDetails(node) };
}

/** A merge request as a list reads it first, without its details. */
export function toMergeRequestSummary(node: GitLabMergeRequestNode): MergeRequestSummary {
  const change = gitlabChangeRequest(node, ORIGINS.gitlab);
  const { path } = change.ref.repository;
  const iid = change.ref.number;
  return {
    id: mergeRequestId(path, iid),
    path,
    iid,
    projectName: change.repositoryName,
    title: change.title,
    url: change.url,
    state: change.state === "open" ? "opened" : change.state,
    draft: change.draft,
    author: change.author,
    createdAt: change.createdAt,
    updatedAt: change.updatedAt,
    mergedAt: change.mergedAt,
    sourceBranch: change.sourceBranch,
    targetBranch: change.targetBranch,
    pipeline: change.checks ? { ...change.checks } : null,
    approvedBy: [...change.approvedBy],
    reviewers: [...change.reviewers],
    comments: change.comments,
    language: null,
  };
}

/** A merge request's details, as `GITLAB_MERGE_REQUEST_DETAIL_FIELDS` reads them. */
export function toMergeRequestDetails(
  node: Pick<GitLabMergeRequestNode, "approved" | "approvalsLeft" | "diffStatsSummary">,
): MergeRequestDetails {
  const { diff, ...rest } = gitlabChangeDetails(node);
  return { ...rest, diff: diff ? { ...diff } : null };
}

/**
 * Whether a merge request the viewer was asked to review still waits on them: open, not a draft,
 * and they haven't approved, asked for changes, or reviewed it since they were asked again.
 */
export function waitsOnReviewer(row: MergeRequestSummary, username: string): boolean {
  if (row.state !== "opened" || row.draft) {
    return false;
  }
  const me = row.reviewers.find((reviewer) => reviewer.username === username);
  return me ? me.state === "waiting" : true;
}

/**
 * A merge request with `details`, or with none known when GitLab couldn't read them: not
 * approved, no approvals counted, and no size.
 */
export function detailed<Person extends GitLabPerson>(
  row: MergeRequestSummary<Person>,
  details: MergeRequestDetails | null,
): GitLabMergeRequest<Person> {
  return { ...row, ...(details ?? { approved: false, approvalsLeft: null, diff: null }) };
}

/**
 * Whether what `mergeRequestStanding` says depends on its details: an open one, not a draft, with
 * no changes asked for, stands by its approvals.
 */
export function standingNeedsDetails(row: MergeRequestSummary): boolean {
  return (
    row.state === "opened" &&
    !row.draft &&
    !row.reviewers.some((reviewer) => reviewer.state === "requestedChanges")
  );
}

/** What a row's line under the title says about where a merge request stands. */
export function mergeRequestStanding(row: GitLabMergeRequest): string {
  if (row.state === "merged") {
    return MERGED();
  }
  if (row.state === "closed") {
    return CLOSED();
  }
  if (row.draft) {
    return DRAFT();
  }
  const changes = row.reviewers.filter((reviewer) => reviewer.state === "requestedChanges");
  if (changes[0]) {
    return fbs(
      ["Changes requested by ", fbs.param("reviewer", changes[0].name)],
      "Where a GitLab merge request stands, under its title: the first reviewer who asked for changes",
    );
  }
  if (row.approved) {
    return row.approvedBy.length > 0 ? approvedBy(row.approvedBy) : APPROVED();
  }
  if (row.approvalsLeft !== null && row.approvalsLeft > 0) {
    return fbs(
      [
        fbs.plural("approval", row.approvalsLeft, { many: "approvals", showCount: "yes" }),
        " needed",
      ],
      "Where a GitLab merge request stands, under its title: how many approvals it still needs",
    );
  }
  return row.reviewers.length > 0
    ? waitingOn(row.reviewers)
    : fbs(
        "No reviewers",
        "Where a GitLab merge request stands, under its title, when no one reviews it",
      );
}

/** Who approved a merge request: one, two, or the first and how many others. */
function approvedBy(people: ReadonlyArray<GitLabPerson>): string {
  const [first, second, ...rest] = people;
  if (!first || !second) {
    return fbs(
      ["Approved by ", fbs.param("approver", first?.name ?? "")],
      "Where a GitLab merge request stands, under its title: the one person who approved it",
    );
  }
  if (rest.length === 0) {
    return fbs(
      [
        "Approved by ",
        fbs.param("first approver", first.name),
        " and ",
        fbs.param("second approver", second.name),
      ],
      "Where a GitLab merge request stands, under its title: the two people who approved it",
    );
  }
  return fbs(
    [
      "Approved by ",
      fbs.param("first approver", first.name),
      " and ",
      fbs.plural("other", rest.length + 1, { many: "others", showCount: "yes" }),
    ],
    "Where a GitLab merge request stands, under its title: the first person who approved it, and how many more did",
  );
}

/** Who a merge request waits on: one reviewer, two, or the first and how many others. */
function waitingOn(people: ReadonlyArray<GitLabPerson>): string {
  const [first, second, ...rest] = people;
  if (!first || !second) {
    return fbs(
      ["Waiting on ", fbs.param("reviewer", first?.name ?? "")],
      "Where a GitLab merge request stands, under its title: the one reviewer it waits on",
    );
  }
  if (rest.length === 0) {
    return fbs(
      [
        "Waiting on ",
        fbs.param("first reviewer", first.name),
        " and ",
        fbs.param("second reviewer", second.name),
      ],
      "Where a GitLab merge request stands, under its title: the two reviewers it waits on",
    );
  }
  return fbs(
    [
      "Waiting on ",
      fbs.param("first reviewer", first.name),
      " and ",
      fbs.plural("other", rest.length + 1, { many: "others", showCount: "yes" }),
    ],
    "Where a GitLab merge request stands, under its title: the first reviewer it waits on, and how many more",
  );
}

// --- Projects ------------------------------------------------------------------------------------

export const PROJECT_FIELDS = `
  id fullPath name description webUrl lastActivityAt starCount
  namespace { fullPath }
`;

export const projectNodeSchema = z.object({
  id: z.string().nullish(),
  fullPath: z.string(),
  name: z.string(),
  description: z.string().nullish(),
  webUrl: z.string().nullish(),
  lastActivityAt: z.string().nullish(),
  starCount: z.number().nullish(),
  namespace: z.object({ fullPath: z.string() }).nullish(),
});

export function toRepositoryRow(node: z.infer<typeof projectNodeSchema>): RepositoryRow {
  return {
    id: repositoryId(node.fullPath),
    path: node.fullPath,
    name: node.name,
    namespace: node.namespace?.fullPath ?? node.fullPath.slice(0, node.fullPath.lastIndexOf("/")),
    description: node.description?.trim() || null,
    url: node.webUrl ?? gitLabProjectUrl(node.fullPath),
    lastActivityAt: time(node.lastActivityAt),
    stars: node.starCount ?? 0,
    language: null,
    openMergeRequestCount: null,
    pipeline: null,
    activity: null,
  };
}

/** A project as GitLab's REST list (`GET /projects?simple=true`) gives it. */
export const restProjectSchema = z.object({
  id: z.number(),
  name: z.string(),
  path_with_namespace: z.string(),
  description: z.string().nullish(),
  web_url: z.string().nullish(),
  last_activity_at: z.string().nullish(),
  star_count: z.number().nullish(),
  namespace: z.object({ full_path: z.string() }).nullish(),
});

export function restProjectRow(project: z.infer<typeof restProjectSchema>): RepositoryRow {
  return toRepositoryRow({
    fullPath: project.path_with_namespace,
    name: project.name,
    description: project.description,
    webUrl: project.web_url,
    lastActivityAt: project.last_activity_at,
    starCount: project.star_count,
    namespace: project.namespace ? { fullPath: project.namespace.full_path } : null,
  });
}

/**
 * What a repository card adds to a project, read for a page of them at once by `fullPaths`: its
 * languages, open merge requests, and the pipelines of its default branch's latest commit (a tree
 * with no `ref` is the default branch's).
 */
export const REPOSITORY_DETAIL_FIELDS = `
  fullPath openMergeRequestsCount
  languages { name share color }
  repository { tree { lastCommit { pipelines(first: 1) { nodes { status } } } } }
`;

/** A project's languages as GraphQL's `languages` gives them, each with its share of the code. */
export const languagesSchema = z
  .array(z.object({ name: z.string(), share: z.number().nullish(), color: z.string().nullish() }))
  .nullish();

/** The language with the largest share, or null for a project with none. */
export function mainLanguage(
  languages: z.infer<typeof languagesSchema>,
): RepositoryLanguage | null {
  const [top] = [...(languages ?? [])].sort((a, b) => (b.share ?? 0) - (a.share ?? 0));
  return top ? { name: top.name, color: top.color ?? null } : null;
}

export const repositoryDetailNodeSchema = z.object({
  fullPath: z.string(),
  openMergeRequestsCount: z.number().nullish(),
  languages: languagesSchema,
  repository: z
    .object({
      tree: z
        .object({
          lastCommit: z
            .object({
              pipelines: z
                .object({ nodes: z.array(z.object({ status: z.string() }).nullable()) })
                .nullish(),
            })
            .nullish(),
        })
        .nullish(),
    })
    .nullish(),
});

export type RepositoryDetails = Pick<
  RepositoryRow,
  "language" | "openMergeRequestCount" | "pipeline"
>;

/** A project's details for its card: its largest language, open merge requests, and pipeline. */
export function toRepositoryDetails(
  node: z.infer<typeof repositoryDetailNodeSchema>,
): RepositoryDetails {
  const status = node.repository?.tree?.lastCommit?.pipelines?.nodes[0]?.status;
  return {
    language: mainLanguage(node.languages),
    openMergeRequestCount: node.openMergeRequestsCount ?? null,
    pipeline: status ? gitlabCheckState(status) : null,
  };
}

/** `rows` with the details read for each, by path; a row with none read stays as it was. */
export function withRepositoryDetails(
  rows: ReadonlyArray<RepositoryRow>,
  details: ReadonlyMap<string, RepositoryDetails>,
): Array<RepositoryRow> {
  return rows.map((row) => {
    const found = details.get(row.path);
    return found ? { ...row, ...found } : row;
  });
}

/** Days a repository's activity covers, today last. */
export const ACTIVITY_DAYS = 21;

const DAY_MS = 24 * 60 * 60_000;

/** The start of the first day `commitsPerDay` counts, in UTC, as GitLab's `since` takes it. */
export function activitySince(now: number): string {
  return new Date((Math.floor(now / DAY_MS) - ACTIVITY_DAYS + 1) * DAY_MS).toISOString();
}

/** `GET /projects/:id/repository/commits?since=…`, read only for when each commit landed. */
export const commitDatesSchema = z.array(z.object({ committed_date: z.string() }));

/**
 * How many commits landed on each of the last `ACTIVITY_DAYS` days (UTC), oldest first and today
 * last. When the read stopped before reaching the first day (`complete` false), days up to and
 * including its oldest commit's aren't fully known, so they're left out: the line starts later
 * rather than claiming those days were quiet.
 */
export function commitsPerDay(
  dates: ReadonlyArray<number>,
  now: number,
  complete: boolean,
): Array<number> {
  const today = Math.floor(now / DAY_MS);
  const first = today - ACTIVITY_DAYS + 1;
  const counts = Array.from({ length: ACTIVITY_DAYS }, () => 0);
  let oldest = today;
  for (const at of dates) {
    const day = Math.floor(at / DAY_MS);
    if (day >= first && day <= today) {
      counts[day - first] = (counts[day - first] ?? 0) + 1;
      oldest = Math.min(oldest, day);
    }
  }
  return complete ? counts : counts.slice(oldest - first + 1);
}

/** The current user's events (`GET /events`), from which their recent projects are read. */
export const eventsSchema = z.array(
  z.object({ project_id: z.number().nullish(), created_at: z.string() }),
);

/** Project ids from newest event to oldest, each once, at most `limit`. */
export function recentProjectIds(
  events: z.infer<typeof eventsSchema>,
  limit: number,
): Array<number> {
  const ids: Array<number> = [];
  for (const event of events) {
    if (typeof event.project_id === "number" && !ids.includes(event.project_id)) {
      ids.push(event.project_id);
      if (ids.length === limit) {
        break;
      }
    }
  }
  return ids;
}

// --- Repository page ------------------------------------------------------------------------------

/** A commit as the repository page lists it. */
export type CommitRow = {
  sha: string;
  shortSha: string;
  title: string;
  authorName: string;
  /** The author's address, for finding them in Graffiti. */
  authorEmail: string | null;
  at: number;
  url: string;
};

/** `GET /projects/:id/repository/commits`. */
export const commitsSchema = z.array(
  z.object({
    id: z.string(),
    short_id: z.string(),
    title: z.string(),
    author_name: z.string(),
    author_email: z.string().nullish(),
    authored_date: z.string(),
    web_url: z.string(),
  }),
);

export function toCommitRows(commits: z.infer<typeof commitsSchema>): Array<CommitRow> {
  return commits.map((commit) => ({
    sha: commit.id,
    shortSha: commit.short_id,
    title: commit.title,
    authorName: commit.author_name,
    authorEmail: commit.author_email ?? null,
    at: time(commit.authored_date) ?? 0,
    url: commit.web_url,
  }));
}

/** `GET /projects/:id`, for what GraphQL doesn't say: where its README is. */
export const projectRestSchema = z.object({
  id: z.number(),
  default_branch: z.string().nullish(),
  readme_url: z.string().nullish(),
});

/**
 * The README's path in the repository and the branch it's on, from the project's `readme_url`
 * (`https://gitlab.example.com/group/project/-/blob/main/README.md`).
 */
export function readmeLocation(
  readmeUrl: string | null | undefined,
  defaultBranch: string | null | undefined,
): { ref: string; file: string } | null {
  if (!readmeUrl || !defaultBranch) {
    return null;
  }
  const marker = `/-/blob/${defaultBranch}/`;
  const at = readmeUrl.indexOf(marker);
  return at === -1
    ? null
    : { ref: defaultBranch, file: decodeURIComponent(readmeUrl.slice(at + marker.length)) };
}

/**
 * A link or image in a README, made absolute against the file it's in, so relative links open the
 * file on GitLab. In-page anchors stay as they are.
 */
export function resolveReadmeUrl(
  url: string,
  base: { path: string; ref: string; file: string },
  kind: "href" | "src",
): string {
  if (url.startsWith("#") || /^[a-z][a-z\d+.-]*:/iu.test(url) || url.startsWith("//")) {
    return url;
  }
  const dir = base.file.includes("/") ? base.file.slice(0, base.file.lastIndexOf("/") + 1) : "";
  const page = kind === "src" ? "raw" : "blob";
  const root = `${ORIGINS.gitlab}/${base.path}/-/${page}/${base.ref}/`;
  return url.startsWith("/")
    ? new URL(url.slice(1), root).toString()
    : new URL(url, root + dir).toString();
}

// --- Merge request page -----------------------------------------------------------------------------

/** One file a merge request changes, with its patch as git writes it. */
export type DiffFile = {
  path: string;
  oldPath: string;
  status: "added" | "deleted" | "renamed" | "modified";
  additions: number;
  deletions: number;
  /** A git patch for `DiffBlock`, or null when GitLab left it out (too large, binary). */
  patch: string | null;
};

/** `GET /projects/:id/merge_requests/:iid/diffs`. */
export const diffsSchema = z.array(
  z.object({
    old_path: z.string(),
    new_path: z.string(),
    diff: z.string().nullish(),
    new_file: z.boolean().nullish(),
    renamed_file: z.boolean().nullish(),
    deleted_file: z.boolean().nullish(),
    too_large: z.boolean().nullish(),
    collapsed: z.boolean().nullish(),
  }),
);

/** Most of a patch kept per file; beyond it the file is listed with no patch. */
export const MAX_PATCH_LENGTH = 40_000;

export function toDiffFiles(diffs: z.infer<typeof diffsSchema>): Array<DiffFile> {
  return diffs.map((file) => {
    let status: DiffFile["status"] = "modified";
    if (file.new_file) {
      status = "added";
    } else if (file.deleted_file) {
      status = "deleted";
    } else if (file.renamed_file) {
      status = "renamed";
    }
    const body = file.diff ?? "";
    const from = status === "added" ? "/dev/null" : `a/${file.old_path}`;
    const to = status === "deleted" ? "/dev/null" : `b/${file.new_path}`;
    // GitLab sends each file's hunks alone; the header makes them a patch DiffBlock can show.
    const patch = `diff --git a/${file.old_path} b/${file.new_path}\n--- ${from}\n+++ ${to}\n${body}`;
    const { added, removed } = editSize([{ patch }]);
    const usable = body !== "" && !file.too_large && body.length <= MAX_PATCH_LENGTH;
    return {
      path: file.new_path,
      oldPath: file.old_path,
      status,
      additions: added,
      deletions: removed,
      patch: usable ? patch : null,
    };
  });
}
