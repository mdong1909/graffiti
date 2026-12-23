import { GRAFFITI_ORIGIN } from "@graffiti/shared/connect/contract.ts";

import { domainList, joinedDomainList } from "./domain-list.ts";
import type { DomainList } from "./domain-list.ts";
import { SERVICES, SERVICE_ORIGINS } from "./services/index.generated.ts";

/**
 * Every outside origin Graffiti links to or calls, in one place. Build URLs from these
 * (`new URL("/browse/RM-1", ORIGINS.jira)`, `${ORIGINS.github}/${login}`) rather than writing
 * a domain out again. Shared by the worker and the browser.
 *
 * An integration's origin comes from its definition (`src/shared/services/<id>.service.ts`),
 * keyed by its id in camelCase; only hosts that aren't an integration's own origin are written
 * here.
 */
export const ORIGINS = {
  ...SERVICE_ORIGINS,
  /** Graffiti itself in production, so a pasted production link is read as one of its pages. */
  graffiti: GRAFFITI_ORIGIN,
  /** Where GitHub's API answers, which Graffiti calls and counts for the status pill. */
  githubApi: SERVICES.github.status.calls,
  /** Where Google Chat's incoming webhooks answer, the only place feedback's Chat post may go. */
  googleChatApi: "https://chat.googleapis.com",
  /** Where GitHub serves people's avatars, which pages show as they are. */
  githubAvatars: "https://avatars.githubusercontent.com",
  /** The incidents board: every ongoing incident, its stage and latest status. */
  incidents: "https://incidents.example.com",
  /** The Access team that signs people into the MCP portal. */
  mcpPortalAuth: "https://example.cloudflareaccess.com",
  /** Where `cloudflared access login` hands its token over. */
  accessLogin: "https://login.cloudflareaccess.org",
  /** Cloudflare's public blog and developer docs, whose feeds News reads. */
  blog: "https://blog.cloudflare.com",
  developers: "https://developers.cloudflare.com",
  void: "https://void.cloud",
  /** The company's Void platform, where its internal apps are deployed and served. */
  voidPlatform: "https://apps.example.com",
} as const;

/** Graffiti's source, on GitHub. */
export const GRAFFITI_SOURCE_URL = `${ORIGINS.github}/mdong1909/graffiti`;

/** The branch Graffiti deploys from, which source links point at. */
export const GRAFFITI_SOURCE_BRANCH = "main";

/** A file in Graffiti's source by its path from the repository's root, at a line when given. */
export function graffitiSourceFileUrl(path: string, line?: number): string {
  const file = path.replace(/^\/+/u, "").split("/").map(encodeURIComponent).join("/");
  return `${GRAFFITI_SOURCE_URL}/blob/${GRAFFITI_SOURCE_BRANCH}/${file}${line ? `#L${line}` : ""}`;
}

/** Graffiti's security model: each protection, the code that enforces it, and its test. */
export const GRAFFITI_SECURITY_URL = graffitiSourceFileUrl("SECURITY.md");

/** Graffiti's Google Chat space, where people ask questions, get support, and send feedback. */
export const GRAFFITI_CHAT_SPACE_URL = `${ORIGINS.googleChat}/app/chat/AAAAexample`;

/*
 * Lists of outside hosts Graffiti treats one way (`domain-list.ts`). They're security-critical
 * (they decide what pages load and what links are trusted as), so they live in code, and
 * `/admin` shows each one read-only (`DOMAIN_LISTS`).
 */

/** Hosts that also serve Confluence: its own, and the one older pages still link to. */
export const CONFLUENCE_DOMAINS = domainList({
  label: "Hosts read as Confluence",
  description: "Links to these hosts open in Graffiti’s wiki.",
  entries: [ORIGINS.confluence, "wiki.example.net"],
});

/** github.com, with and without `www.`. */
export const GITHUB_DOMAINS = domainList({
  label: "Hosts read as GitHub",
  description: "Links to these hosts get Graffiti’s GitHub previews.",
  entries: [ORIGINS.github, "www.github.com"],
});

/**
 * Where a news post's pictures may load from: the blog and the developer docs, the two sites
 * News reads, so a post can't make readers' browsers load anything from a host beyond those two.
 */
export const NEWS_IMAGE_DOMAINS = domainList({
  label: "News images",
  description: "Images in blog posts and changelog entries load only from these hosts.",
  entries: [ORIGINS.blog, ORIGINS.developers],
});

/**
 * Where a picture in Markdown people write (the editor, comments) may load from, besides
 * Graffiti's own uploads. Every other address shows as its alt text, so a document can't make
 * readers' browsers call a host that would learn who read it and when.
 */
export const MARKDOWN_IMAGE_DOMAINS = joinedDomainList({
  label: "Markdown images",
  description:
    "Images in documents people write load from Graffiti’s uploads or these hosts. Anything else renders as its alt text.",
  lists: [NEWS_IMAGE_DOMAINS],
  entries: [ORIGINS.githubAvatars],
});

/**
 * Every outside host a page may load a picture from: the content policy's `img-src`
 * (`content-policy.ts`), built from the lists above so it can't fall behind them. The wiki is
 * there because its proxy redirects to it for an image it can't fetch itself
 * (`routes/api/confluence/[...path].ts`).
 */
export const PAGE_IMAGE_DOMAINS = joinedDomainList({
  label: "Page images",
  description:
    "The content policy’s external image hosts: the lists above, and the wiki for images its proxy can’t fetch.",
  lists: [NEWS_IMAGE_DOMAINS, MARKDOWN_IMAGE_DOMAINS],
  entries: [ORIGINS.githubAvatars, ORIGINS.confluence],
});

/** Every list, in the order `/admin` shows them. */
export const DOMAIN_LISTS: ReadonlyArray<DomainList> = [
  CONFLUENCE_DOMAINS,
  GITHUB_DOMAINS,
  NEWS_IMAGE_DOMAINS,
  MARKDOWN_IMAGE_DOMAINS,
  PAGE_IMAGE_DOMAINS,
];

/** Hosts that also serve Confluence, as a set to match a link's host against. */
export const CONFLUENCE_HOSTS: ReadonlySet<string> = CONFLUENCE_DOMAINS.hosts;

/** github.com, with and without `www.`, as a set to match a link's host against. */
export const GITHUB_HOSTS: ReadonlySet<string> = GITHUB_DOMAINS.hosts;
