import { GITHUB_HOSTS } from "./origins.ts";

/** A GitHub repository, as `owner/name`. */
export interface GitHubRepoRef {
  owner: string;
  name: string;
}

const SEGMENT = /^[A-Za-z0-9_.-]+$/;

/**
 * The repository a github.com URL points into (`https://github.com/cloudflare/workerd/tree/main/src`
 * → cloudflare/workerd), or `null` for anything else, including GitHub pages that aren't a repo.
 */
export function parseGitHubRepoUrl(value: string | null | undefined): GitHubRepoRef | null {
  if (!value) {
    return null;
  }
  let url: URL;
  try {
    url = new URL(value.replace(/^url:/, ""));
  } catch {
    return null;
  }
  if (!GITHUB_HOSTS.has(url.hostname)) {
    return null;
  }
  const [owner, rawName] = url.pathname.split("/").filter(Boolean);
  const name = rawName?.replace(/\.git$/, "");
  if (!owner || !name || !SEGMENT.test(owner) || !SEGMENT.test(name)) {
    return null;
  }
  // Top-level GitHub pages that look like `owner/name` but aren't repositories.
  if (["orgs", "settings", "marketplace", "sponsors", "apps", "features"].includes(owner)) {
    return null;
  }
  return { owner, name };
}

/** True when `value` is a link to github.com, for picking the GitHub mark over GitLab's. */
export function isGitHubUrl(value: string | null | undefined): boolean {
  return parseGitHubRepoUrl(value) !== null;
}

/**
 * What a github.com link points at, for its preview: a pull request or issue
 * (`/owner/name/pull/12`, `/owner/name/issues/34`, with any tab or anchor after), or the
 * repository itself (`/owner/name` and nothing more). File, commit and other links are `null`;
 * they stay plain links.
 */
export function parseGitHubItemUrl(
  value: string,
): (GitHubRepoRef & { number: number | null }) | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  const repo = parseGitHubRepoUrl(value);
  if (!repo) {
    return null;
  }
  const rest = url.pathname.split("/").filter(Boolean).slice(2);
  if (rest.length === 0) {
    return url.search === "" ? { ...repo, number: null } : null;
  }
  const number = Number(rest[1]);
  return (rest[0] === "pull" || rest[0] === "issues") && Number.isInteger(number) && number > 0
    ? { ...repo, number }
    : null;
}

/** A link preview's id: `owner/name#12` for a pull request or issue, `owner/name` for a repo. */
export function formatGitHubItemId({
  owner,
  name,
  number,
}: GitHubRepoRef & { number: number | null }): string {
  return number === null ? `${owner}/${name}` : `${owner}/${name}#${number}`;
}

const ITEM_ID = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)(?:#([1-9]\d{0,8}))?$/;

/** The reverse of `formatGitHubItemId`. */
export function parseGitHubItemId(id: string): (GitHubRepoRef & { number: number | null }) | null {
  const match = ITEM_ID.exec(id);
  return match?.[1] && match[2]
    ? { owner: match[1], name: match[2], number: match[3] ? Number(match[3]) : null }
    : null;
}
