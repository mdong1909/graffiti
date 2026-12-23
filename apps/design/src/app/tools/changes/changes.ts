import { z } from "zod";

import type { JsonObject } from "../../shared/json.ts";
import { ORIGINS } from "../../shared/origins.ts";
import { COMPANY_WINDOW_MS, personOf } from "./changelog.ts";
import type { ChangelogSearch } from "./changelog.ts";

/*
 * Production changes other than releases, from the Changelog: change requests people file in
 * Jira, Terraform applies through Atlantis, Kubernetes syncs through Argo CD, and DNS pushes
 * through OctoDNS. Releases come from `changelog.ts`, which folds Release Manager's steps into
 * deploys; this reads each other kind's documents as they are, one change each. Plain data and
 * pure functions, shared by the worker and the browser.
 */

/** A kind of change that isn't a release. */
export type ChangeKind = "request" | "terraform" | "kubernetes" | "dns";

export const CHANGE_KINDS: ReadonlyArray<ChangeKind> = [
  "request",
  "terraform",
  "kubernetes",
  "dns",
];

/** What one kind's changes are called in a sentence. */
export const CHANGE_NOUNS: Record<ChangeKind, string> = {
  request: "Change requests",
  terraform: "Terraform applies",
  kubernetes: "Kubernetes syncs",
  dns: "DNS pushes",
};

/** The Changelog's `event_source` each kind is written under. */
const SOURCES: Record<ChangeKind, string> = {
  request: "jira",
  terraform: "atlantis",
  kubernetes: "argocd",
  dns: "OctoCF",
};

/** Most of one kind a list reads; the busiest, change requests, have about twenty an hour. */
export const MAX_PER_KIND = 300;

/** How far back the company-wide list of other changes reads, as far as its releases do. */
export const CHANGES_WINDOW_MS = COMPANY_WINDOW_MS;

/**
 * One production change that isn't a release. Its person is a username as read; fate serves them
 * as a `Person` beside it (`fate.server.ts`).
 */
export type Change = {
  /** Its Changelog document. */
  id: string;
  kind: ChangeKind;
  /** What changed: a change request's summary, a Terraform project, an app, a DNS zone. */
  title: string;
  /** More about it: the branch applied, the cluster synced, what a DNS push did. */
  summary: string | null;
  /** The person who made it, by Graffiti username; null when automation did. */
  person: string | null;
  /** Who made it when that isn't a person Graffiti knows: a name, or the system that did it. */
  by: string | null;
  /** A change request's key and status. */
  ticket: string | null;
  status: string | null;
  /** In ms since the epoch. */
  at: number;
  /** The change where it happened: the request, the merge request applied, the job. */
  url: string | null;
};

/** What a list of other changes says: the changes, or why there are none to show. */
export type ChangeResult =
  | {
      status: "ok";
      changes: Array<Change>;
      window: number;
      /**
       * For each kind that had more than the list holds, the time of the oldest one it kept:
       * earlier changes of that kind are missing, not absent.
       */
      truncated: Partial<Record<ChangeKind, number>>;
    }
  | { status: "failed" };

/** A Changelog document's fields these kinds read. Everything is optional in the index. */
const SourceSchema = z
  .object({
    source_timestamp: z.string(),
    event_source: z.string(),
    actor: z.string().nullish(),
    message: z.string().nullish(),
    link: z.string().nullish(),
    tags: z.array(z.string()).nullish(),
    backstage_component: z.string().nullish(),
    "jira.status": z.string().nullish(),
    "jira.labels": z.string().nullish(),
    "cfsetup.service": z.string().nullish(),
    "bitbucket.repo": z.string().nullish(),
    "argocd.application": z.string().nullish(),
    "k8s.cluster": z.string().nullish(),
    "k8s.namespace": z.string().nullish(),
  })
  .loose();

const HitSchema = z.object({ _id: z.string(), _source: SourceSchema }).loose();

export const ChangeSearchResponseSchema = z
  .object({ hits: z.object({ hits: z.array(HitSchema) }).loose() })
  .loose();

export type ChangeHit = z.infer<typeof HitSchema>;

type Source = ChangeHit["_source"];

function tagValue(tags: ReadonlyArray<string>, name: string): string | null {
  const prefix = `${name}=`;
  const tag = tags.find((value) => value.startsWith(prefix));
  return tag?.slice(prefix.length).trim() || null;
}

/** Jira's `+0000` offsets as JavaScript reads them (`+00:00`). */
function timeOf(value: string): number {
  return Date.parse(value.replace(/([+-]\d{2})(\d{2})$/u, "$1:$2"));
}

function text(value: string | null | undefined): string | null {
  return value?.trim() || null;
}

/** `Applied <branch> to <repository> <project>`, as Atlantis writes each apply. */
const TERRAFORM_APPLY = /^applied\s+(\S+)\s+to\s+(\S+)\s+(.+)$/iu;

/** OctoDNS's `Creates=0, Updates=1, Deletes=0, …` as words: `1 update`. */
export function dnsSummary(summary: string | null): string | null {
  if (!summary) {
    return null;
  }
  const counts = [
    ["Creates", "create", "creates"],
    ["Updates", "update", "updates"],
    ["Deletes", "delete", "deletes"],
  ].flatMap(([key = "", one, many]) => {
    const count = Number(new RegExp(`${key}=(\\d+)`, "u").exec(summary)?.[1] ?? 0);
    return count > 0 ? [`${count} ${count === 1 ? one : many}`] : [];
  });
  return counts.length > 0 ? counts.join(", ") : null;
}

function requestOf(id: string, source: Source, at: number): Change | null {
  const ticket = source.link?.match(/\/browse\/([A-Z][A-Z0-9]+-\d+)/u)?.[1];
  const title = text(source.message);
  if (!ticket || !title) {
    return null;
  }
  const person = personOf(source.actor);
  const service = text(source["cfsetup.service"]);
  return {
    id,
    kind: "request",
    title,
    summary: service ? `Deploys ${service} with cfsetup` : text(source.backstage_component),
    person,
    by: person ? null : service ? "cfsetup" : text(source.actor),
    ticket,
    status: text(source["jira.status"]),
    at,
    url: new URL(`/browse/${ticket}`, ORIGINS.jira).toString(),
  };
}

function terraformOf(id: string, source: Source, at: number): Change | null {
  const message = text(source.message);
  if (!message) {
    return null;
  }
  const apply = TERRAFORM_APPLY.exec(message);
  const repository = apply?.[2] ?? text(source["bitbucket.repo"]);
  const project = apply?.[3]?.trim();
  return {
    id,
    kind: "terraform",
    title: project && repository ? `${project} in ${repository.split("/").at(-1)}` : message,
    summary: apply?.[1] ?? null,
    person: personOf(source.actor),
    by: personOf(source.actor) ? null : text(source.actor),
    ticket: null,
    status: null,
    at,
    url: text(source.link),
  };
}

function kubernetesOf(id: string, source: Source, at: number): Change | null {
  const application = text(source["argocd.application"]);
  if (!application) {
    return null;
  }
  const where = [text(source["k8s.cluster"]), text(source["k8s.namespace"])].filter(Boolean);
  return {
    id,
    kind: "kubernetes",
    title: application,
    summary: where.length > 0 ? `Synced in ${where.join("/")}` : "Synced",
    person: null,
    by: "Argo CD",
    ticket: null,
    status: null,
    at,
    url: null,
  };
}

function dnsOf(id: string, source: Source, at: number): Change | null {
  const tags = source.tags ?? [];
  const zone = tagValue(tags, "octodns.zone")?.replace(/\.$/u, "");
  if (!zone) {
    return null;
  }
  return {
    id,
    kind: "dns",
    title: zone,
    summary: dnsSummary(tagValue(tags, "octodns.summary")),
    person: null,
    by: tagValue(tags, "teamcity.triggeredby") ?? "OctoDNS",
    ticket: null,
    status: null,
    at,
    url: text(source.link),
  };
}

type Parser = (id: string, source: Source, at: number) => Change | null;

const PARSERS = new Map<string, Parser>([
  ["jira", requestOf],
  ["atlantis", terraformOf],
  ["argocd", kubernetesOf],
  ["OctoCF", dnsOf],
]);

/**
 * The Changelog's documents as changes, newest first. Documents from sources Graffiti doesn't
 * read, without what their kind needs, or that it can't date are left out.
 */
export function parseChangeHits(hits: ReadonlyArray<ChangeHit>): Array<Change> {
  const changes = hits.flatMap((hit) => {
    const at = timeOf(hit._source.source_timestamp);
    const parse = PARSERS.get(hit._source.event_source);
    const change = parse && Number.isFinite(at) ? parse(hit._id, hit._source, at) : null;
    return change ? [change] : [];
  });
  return changes.sort((a, b) => b.at - a.at || a.id.localeCompare(b.id));
}

/** Every kind's changes together, and which kinds were cut short. */
export type MergedChanges = {
  changes: Array<Change>;
  truncated: Partial<Record<ChangeKind, number>>;
};

/**
 * Each kind's changes, newest first, and for each kind that filled its search, the time of the
 * oldest it kept.
 */
export function mergeChangeKinds(
  found: ReadonlyArray<{ kind: ChangeKind; hits: ReadonlyArray<ChangeHit> }>,
  limit = MAX_PER_KIND,
): MergedChanges {
  const truncated: Partial<Record<ChangeKind, number>> = {};
  const changes: Array<Change> = [];
  for (const { kind, hits } of found) {
    const parsed = parseChangeHits(hits);
    if (hits.length >= limit) {
      const oldest = parsed.at(-1);
      if (oldest) {
        truncated[kind] = oldest.at;
      }
    }
    changes.push(...parsed);
  }
  return {
    changes: changes.sort((a, b) => b.at - a.at || a.id.localeCompare(b.id)),
    truncated,
  };
}

const FIELDS = Object.keys(SourceSchema.shape);

/**
 * One kind's changes in the last `windowMs`, newest first. A change request is kept once, at
 * its latest state, and Release Manager's own requests are left out (its releases say more).
 * With `components`, only change requests filed against those Backstage components; with
 * `actor` (a username), only changes that person made.
 */
export function changeSearch(
  kind: ChangeKind,
  now: number,
  {
    windowMs = CHANGES_WINDOW_MS,
    components,
    actor,
    limit = MAX_PER_KIND,
  }: {
    windowMs?: number;
    components?: ReadonlyArray<string>;
    actor?: string;
    limit?: number;
  } = {},
): ChangelogSearch {
  const filter: Array<JsonObject> = [
    { term: { event_source: SOURCES[kind] } },
    { range: { source_timestamp: { gte: new Date(now - windowMs).toISOString() } } },
  ];
  if (components) {
    filter.push({ terms: { backstage_component: [...components] } });
  }
  if (actor) {
    // The Changelog names people by their email, or for some sources by their username.
    filter.push({ terms: { actor: [actor, `${actor}@example.com`] } });
  }
  const search: ChangelogSearch = {
    size: limit,
    sort: [{ source_timestamp: "desc" }],
    _source: FIELDS,
    query: { bool: { filter } },
  };
  if (kind === "request") {
    search.collapse = { field: "link" };
    search.query.bool.must_not = [{ wildcard: { "jira.labels": "*release-manager*" } }];
  }
  return search;
}
