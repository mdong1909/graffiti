import { ORIGINS } from "./origins.ts";

/** A file in a repository, as a link to it names it, at a line when it points at one. */
export interface CodeFileLink {
  /** The repository's path on its host: "cloudflare/agw/agw-gateway". */
  repo: string;
  path: string;
  line: number | null;
}

function decode(part: string): string | null {
  try {
    return decodeURIComponent(part);
  } catch {
    return null;
  }
}

/** The first line in a `#L12`, `#L12-20` or `#L12-L20` fragment. */
function hashLine(hash: string): number | null {
  const line = /^#L(\d+)/u.exec(hash)?.[1];
  return line ? Number(line) : null;
}

/**
 * The file a Sourcebot link opens: `/browse/<host>/<repo>@<rev>/-/blob/<path>`, with the line
 * from `?highlightRange=12:1,20:1` (older versions put `/~` before `/browse`).
 */
function sourcebotFile(url: URL): CodeFileLink | null {
  const match = /^(?:\/~)?\/browse\/[^/]+\/(.+?)@.+?\/-\/blob\/(.+)$/u.exec(url.pathname);
  const repo = match?.[1] && decode(match[1]);
  const path = match?.[2] && decode(match[2]);
  if (!repo || !path) {
    return null;
  }
  const line = /^(\d+)/u.exec(url.searchParams.get("highlightRange") ?? "")?.[1];
  return { repo, path: path.replace(/^\/+/u, ""), line: line ? Number(line) : null };
}

/** The file a GitLab link opens: `/<group>/<project>/-/blob/<ref>/<path>#L12`. */
function gitlabFile(url: URL): CodeFileLink | null {
  const match = /^\/(.+?)\/-\/blob\/[^/]+\/(.+)$/u.exec(url.pathname);
  const repo = match?.[1] && decode(match[1]);
  const path = match?.[2] && decode(match[2]);
  return repo && path ? { repo, path, line: hashLine(url.hash) } : null;
}

/** The file a link to Sourcebot or Cloudflare's GitLab opens, or null for any other link. */
export function parseCodeFileLink(url: URL): CodeFileLink | null {
  if (url.origin === ORIGINS.sourcebot) {
    return sourcebotFile(url);
  }
  if (url.origin === ORIGINS.gitlab) {
    return gitlabFile(url);
  }
  return null;
}

/** How a file link reads: the repository's name, the path, and the line, `agw-gateway/src/a.ts#L12`. */
export function codeFileLabel({ repo, path, line }: CodeFileLink): string {
  const name = repo.split("/").at(-1) ?? repo;
  return `${name}/${path}${line ? `#L${line}` : ""}`;
}
