import {
  domainCheck,
  duplicateCheck,
  embedCheck,
  livenessCheck,
  lookalikeCheck,
  parseLink,
  wordFinding,
} from "@graffiti/shared/review/checks/index.ts";
import type {
  ReviewFinding,
  Embeddability,
  SubmittedLink,
  LinkProbe,
  ListedSubmission,
  Trusted,
} from "@graffiti/shared/review/checks/index.ts";
import { fbs } from "fbtee";

import { CONFLUENCE_HOSTS, ORIGINS } from "../../shared/origins.ts";

/**
 * The apps directory's rules, as plain functions the mutations, the daily check and the form
 * share, so each can be tested without a database.
 */

/** Domains Cloudflare owns: an app on one passes the domain check. */
export const COMPANY_ZONES: ReadonlyArray<string> = [
  "cloudflare.com",
  "example.com",
  "cloudflare.net",
  "example.com",
  ".example.net",
];

/** Hosting where anyone on the internet can get a name: allowed, but the reviewer looks twice. */
export const OPEN_HOSTING: ReadonlyArray<string> = [
  // Any Void project gets a name here, so each is a site of its own, though the zone is ours.
  "apps.example.com",
  "workers.dev",
  "pages.dev",
  "github.io",
  "vercel.app",
  "netlify.app",
  "web.app",
  "firebaseapp.com",
  "script.google.com",
  "sites.google.com",
];

function hostOf(origin: string): string {
  return new URL(origin).hostname;
}

/** Where Graffiti runs in production, for jobs, which have no request to take an origin from. */
export const GRAFFITI_ORIGIN = "https://graffiti.apps.example.com";

/**
 * Names people trust whatever the directory holds, with the hosts each may link to. A
 * submission that claims one but links elsewhere, or a host one letter from one, is a lookalike.
 * Only names that aren't everyday words: "People" or "Wiki" would flag every team's page about them.
 */
export const TRUSTED_SERVICES: ReadonlyArray<Trusted> = [
  { name: "Graffiti", hosts: [hostOf(GRAFFITI_ORIGIN)] },
  { name: "Jira", hosts: [hostOf(ORIGINS.jira)] },
  { name: "Confluence", hosts: [...CONFLUENCE_HOSTS] },
  { name: "GitLab", hosts: [hostOf(ORIGINS.gitlab)] },
  { name: "Backstage", hosts: [hostOf(ORIGINS.backstage)] },
  { name: "Opal", hosts: [hostOf(ORIGINS.opal)] },
  { name: "Cloudflare Access", hosts: ["cloudflareaccess.com"] },
  { name: "Okta", hosts: ["okta.com"] },
];

/** What a submission says, before it's checked. */
export interface AppDraft {
  name: string;
  url: string;
}

/** An app already in the directory, as the checks compare against it. */
export interface ListedApp {
  id: string;
  name: string;
  url: string;
  /** Only approved apps are trusted; pending ones are still checked for duplicates. */
  listed: boolean;
}

function parsedOrNull(url: string): SubmittedLink | null {
  const result = parseLink(url);
  return result.ok ? result.link : null;
}

/** Everything trusted for a submission to be compared against: services and approved apps. */
export function trustedFor(apps: ReadonlyArray<ListedApp>): Array<Trusted> {
  return [
    ...TRUSTED_SERVICES,
    ...apps.flatMap((app) => {
      const link = app.listed ? parsedOrNull(app.url) : null;
      return link ? [{ name: app.name, hosts: [link.host] }] : [];
    }),
  ];
}

export type CheckedDraft =
  | { ok: true; link: SubmittedLink; checks: Array<ReviewFinding> }
  | { ok: false; problem: string };

/**
 * Runs the checks that need no network on a submission: lookalike, duplicate and domain.
 * `self` is the app being edited, left out of the comparison. A link that doesn't parse, or an
 * exact duplicate, can't be submitted; everything else goes to the reviewer.
 */
export function checkDraft(
  draft: AppDraft,
  apps: ReadonlyArray<ListedApp>,
  { self = null }: { self?: string | null } = {},
): CheckedDraft {
  const parsed = parseLink(draft.url);
  if (!parsed.ok) {
    return { ok: false, problem: parsed.problem };
  }
  if (parsed.link.host === hostOf(GRAFFITI_ORIGIN)) {
    return {
      ok: false,
      problem: fbs(
        "Graffiti itself can’t be added as an app.",
        "Error when someone adds Graffiti's own address as an app",
      ),
    };
  }
  const others = apps.filter((app) => app.id !== self);
  const listed: Array<ListedSubmission> = others.flatMap((app) => {
    const link = parsedOrNull(app.url);
    return link ? [{ id: app.id, title: app.name, link }] : [];
  });
  const duplicate = duplicateCheck(parsed.link, listed);
  if (duplicate.level === "fail") {
    return { ok: false, problem: wordFinding(duplicate).detail };
  }
  return {
    ok: true,
    link: parsed.link,
    checks: [
      lookalikeCheck(
        { name: draft.name, host: parsed.link.host },
        { trusted: trustedFor(others), companyZones: COMPANY_ZONES, openHosting: OPEN_HOSTING },
      ),
      duplicate,
      domainCheck(parsed.link.host, { companyZones: COMPANY_ZONES, openHosting: OPEN_HOSTING }),
    ],
  };
}

/** The checks with the network ones added, once the link has been fetched. */
export function withProbe(
  checks: ReadonlyArray<ReviewFinding>,
  probe: LinkProbe,
  embed: Embeddability,
): Array<ReviewFinding> {
  return [...checks, livenessCheck(probe), embedCheck(embed)];
}

/** Whether a change to an approved app needs review: its name or link, the parts people trust. */
export function needsReview(before: AppDraft, after: AppDraft): boolean {
  return before.name.trim() !== after.name.trim() || before.url.trim() !== after.url.trim();
}

/** The name and link of one version of an app. */
export type AppVersion = { name: string; url: string };

/** The versions of an app one viewer gets: the approved one, and the change waiting if they may see it. */
export type AppVersions = { shown: AppVersion; waiting: AppVersion | null };

/**
 * Which versions of an app a viewer gets while a change to its name or link waits for review.
 * Everyone sees the approved version, listed as before, until an admin approves the change; only
 * those who can edit the app (its owners and admins) also see the change waiting. Nobody else can
 * tell a change is waiting, so a lookalike rename looks like any other.
 */
export function versionsFor(
  approved: AppVersion,
  waiting: AppVersion | null,
  canEdit: boolean,
): AppVersions {
  return {
    shown: { name: approved.name, url: approved.url },
    waiting: canEdit && waiting ? { name: waiting.name, url: waiting.url } : null,
  };
}

/** Whether `value` could be an app's slug, the last part of `/apps/<slug>`. */
export function isAppSlug(value: string): boolean {
  return /^[a-z0-9-]{1,60}$/.test(value);
}

/** The address an app is found at, `/apps/<slug>`: its name in lowercase words, joined by hyphens. */
export function slugFor(name: string): string {
  const slug = name
    .normalize("NFKD")
    .replaceAll(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/, "");
  return slug === "" ? "app" : slug;
}

/** `slug`, or `slug-2`, `slug-3` and so on: the first `taken` doesn't hold. */
/** Slugs the directory's own pages use (`/apps/new`), so no app can take them. */
const RESERVED_SLUGS: ReadonlySet<string> = new Set(["new"]);

export function uniqueSlug(slug: string, taken: ReadonlySet<string>): string {
  const free = (candidate: string) => !taken.has(candidate) && !RESERVED_SLUGS.has(candidate);
  if (free(slug)) {
    return slug;
  }
  for (let n = 2; ; n++) {
    const candidate = `${slug}-${n}`;
    if (free(candidate)) {
      return candidate;
    }
  }
}
