/**
 * Repositories and their pull or merge requests, recognized from any address people paste or git
 * records: a repository's page or any page under it, an HTTPS clone URL, `ssh://`, or git's
 * scp-style `[user@]host:path`. Only GitHub and GitLab have addresses to recognize; a repository
 * on Cloudflare Artifacts is reached through the app that made it. Each app passes the origins it
 * reads each host at (`GitHostOrigins`), since GitLab runs on a company's own host. Parsing goes
 * through `URL`, never patterns, so an address only matches the way git and the host read it.
 */

/** Where a repository is hosted. */
export type GitHost = "github" | "gitlab" | "artifacts";

/**
 * A repository: its host, and its path there as the host names it (`owner/name` on GitHub,
 * `group/subgroup/project` on GitLab). GitHub paths are lowercased, since GitHub ignores their
 * case, so one repository always has one path.
 */
export interface GitRepository {
  readonly host: GitHost;
  readonly path: string;
}

/** A pull request (GitHub) or merge request (GitLab): its repository and its number there. */
export interface GitChangeRef {
  readonly repository: GitRepository;
  readonly number: number;
}

/** The web origin an app reads each host at, such as `{ github: "https://github.com" }`. */
export type GitHostOrigins = Readonly<Partial<Record<"github" | "gitlab", string>>>;

/** Whether `path` is a repository's path on `host`: GitHub's `owner/name`, or GitLab's groups and project. */
export function isRepositoryPath(host: "github" | "gitlab", path: string): boolean {
  const segments = path.split("/");
  return (
    (host === "github" ? segments.length === 2 : segments.length >= 2) &&
    segments.every(isPathSegment)
  );
}

/** The repository `address` names on one of `origins`' hosts, or `null` for none. */
export function recognizeRepository(
  address: string,
  origins: GitHostOrigins,
): GitRepository | null {
  return read(address, origins)?.repository ?? null;
}

/**
 * The repository a git remote's URL names, exactly: a clone URL, `ssh://` or scp-style address,
 * or a repository's own page, never a page under it, so one repository is never keyed twice.
 */
export function recognizeRemote(url: string, origins: GitHostOrigins): GitRepository | null {
  const found = read(url, origins);
  return found?.whole === true ? found.repository : null;
}

/** The pull or merge request `address` names on one of `origins`' hosts, or `null` for none. */
export function recognizeChange(address: string, origins: GitHostOrigins): GitChangeRef | null {
  const found = read(address, origins);
  return found?.number === undefined
    ? null
    : { repository: found.repository, number: found.number };
}

function read(
  address: string,
  origins: GitHostOrigins,
): { repository: GitRepository; whole: boolean; number?: number } | null {
  const url = pageOf(address);
  if (url === null) {
    return null;
  }
  const host = (["github", "gitlab"] as const).find((name) => sameHost(origins[name], url));
  if (host === undefined) {
    return null;
  }
  const parts: Array<string> = [];
  for (const segment of url.pathname.split("/")) {
    const part = segment === "" ? "" : decoded(segment);
    if (part === null) {
      return null;
    }
    if (part !== "") {
      parts.push(part);
    }
  }
  return host === "github" ? readGitHub(parts) : readGitLab(parts);
}

// `owner/name`, then any page under it; a pull request is `owner/name/pull/<number>`.
function readGitHub(segments: ReadonlyArray<string>) {
  const [owner = "", name = "", page, number] = segments;
  const path = `${owner}/${name}`.toLowerCase();
  if (!isRepositoryPath("github", path)) {
    return null;
  }
  const repository: GitRepository = { host: "github", path };
  const whole = segments.length === 2;
  const pull = page === "pull" ? positiveInteger(number) : null;
  return pull === null ? { repository, whole } : { repository, whole, number: pull };
}

// Groups and the project, then GitLab's `-` before any page under it; a merge request is
// `<path>/-/merge_requests/<number>`.
function readGitLab(segments: ReadonlyArray<string>) {
  const dash = segments.indexOf("-");
  const path = (dash === -1 ? segments : segments.slice(0, dash)).join("/");
  if (!isRepositoryPath("gitlab", path)) {
    return null;
  }
  const repository: GitRepository = { host: "gitlab", path };
  const whole = dash === -1;
  const [page, number] = whole ? [] : segments.slice(dash + 1);
  const merge = page === "merge_requests" ? positiveInteger(number) : null;
  return merge === null ? { repository, whole } : { repository, whole, number: merge };
}

// The address as a web page on its host: a page or HTTPS clone URL as it is, and an SSH or
// scp-style remote as the HTTPS page of the same path. A trailing `.git` or `/` is dropped.
function pageOf(address: string): URL | null {
  let rest = address.trim();
  while (rest.endsWith("/")) {
    rest = rest.slice(0, -1);
  }
  if (rest.endsWith(".git")) {
    rest = rest.slice(0, -".git".length);
  }
  if (URL.canParse(rest)) {
    const url = new URL(rest);
    if (url.protocol === "https:" || url.protocol === "http:") {
      return url;
    }
    return url.protocol === "ssh:" || url.protocol === "git+ssh:"
      ? page(url.hostname, url.pathname.slice(1))
      : null;
  }
  // Git's `[user@]host:path`: a colon before any slash.
  const colon = rest.indexOf(":");
  const slash = rest.indexOf("/");
  if (colon <= 0 || (slash !== -1 && slash < colon)) {
    return null;
  }
  return page(rest.slice(rest.lastIndexOf("@", colon) + 1, colon), rest.slice(colon + 1));
}

function page(host: string, path: string): URL | null {
  const address = `https://${host}/${path}`;
  return host === "" || !URL.canParse(address) ? null : new URL(address);
}

function sameHost(origin: string | undefined, url: URL): boolean {
  return origin !== undefined && URL.canParse(origin) && new URL(origin).hostname === url.hostname;
}

function decoded(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

// A path segment both hosts allow: letters, digits, `_`, `-` and `.`, and not `.`, `..` or `-`.
function isPathSegment(segment: string): boolean {
  return (
    segment !== "" &&
    segment !== "." &&
    segment !== ".." &&
    segment !== "-" &&
    everyCharacter(
      segment,
      (character) =>
        (character >= "a" && character <= "z") ||
        (character >= "A" && character <= "Z") ||
        isDigit(character) ||
        character === "_" ||
        character === "-" ||
        character === ".",
    )
  );
}

function everyCharacter(text: string, test: (character: string) => boolean): boolean {
  for (const character of text) {
    if (!test(character)) {
      return false;
    }
  }
  return true;
}

function isDigit(character: string): boolean {
  return character >= "0" && character <= "9";
}

function positiveInteger(text: string | undefined): number | null {
  if (text === undefined || text === "" || !everyCharacter(text, isDigit)) {
    return null;
  }
  const value = Number(text);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}
