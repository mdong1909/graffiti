import { z } from "zod";

import type { JsonObject } from "../../shared/json.ts";
import { ORIGINS } from "../../shared/origins.ts";

/*
 * Production changes from the Changelog, the Elasticsearch index (`changelog-*`) every Release
 * Manager step, change request, Salt run, Kubernetes change and Terraform apply is written to.
 * Plain data and pure functions, shared by the worker and the browser: the searches Graffiti
 * sends, how hits become events, and how a release's events become one deploy.
 */

/** The Changelog's indexes, one a month. */
export const CHANGELOG_INDEX = "changelog-2*";

/** How far back the company-wide list reads: long enough to span a quiet weekend. */
export const COMPANY_WINDOW_MS = 3 * 24 * 60 * 60_000;

/** How far back a service's or team's list reads. */
export const SCOPED_WINDOW_MS = 30 * 24 * 60 * 60_000;

/** Most events one search reads; a busy weekday has about a thousand people's steps. */
export const MAX_EVENTS = 500;

/** Most deploys a list holds. */
export const MAX_DEPLOYS = 60;

/** What a release changes: code (a version or a Worker), configuration (VKV), or a Salt gate. */
export type DeployKind = "code" | "config" | "gate";

export const DEPLOY_KINDS: ReadonlyArray<DeployKind> = ["code", "config", "gate"];

/** Where a release stands: moving along, finished, rolled back, or given up. */
export type DeployState = "rolling" | "done" | "reverted" | "abandoned";

/**
 * One release of one Release Manager service, from its steps in the Changelog. Its people are
 * usernames as read; fate serves each as a `DeployPerson` (`fate.server.ts`).
 */
export type Deploy = {
  /** Release Manager's id for the release. */
  id: string;
  /** The Release Manager service released, like `pingora-origin`. */
  service: string;
  kind: DeployKind;
  version: string | null;
  /** The last step it reached, as Release Manager names it (`RoW`, `25`, `canary,eagle`). */
  stage: string | null;
  state: DeployState;
  /** Its change request (`CR-1234567`), and what that says the release is for. */
  ticket: string | null;
  summary: string | null;
  /** The people who moved it along, first to act first. Bots are left out. */
  people: Array<string>;
  /** Backstage teams Release Manager tagged it with, as slugs. */
  teams: Array<string>;
  /** Its first and latest step in the window read, in ms since the epoch. */
  startedAt: number;
  at: number;
  /** The release in Release Manager. */
  url: string;
};

/** What a list of deploys says: the deploys, or why there are none to show. */
export type DeployResult =
  | { status: "ok"; deploys: Array<Deploy>; window: number }
  | { status: "failed" };

/** A Changelog document's fields that Graffiti reads. Everything is optional in the index. */
const SourceSchema = z
  .object({
    source_timestamp: z.string(),
    event_source: z.string(),
    actor: z.string().nullish(),
    message: z.string().nullish(),
    link: z.string().nullish(),
    tags: z.array(z.string()).nullish(),
    backstage_component: z.string().nullish(),
    "release-manager.action": z.string().nullish(),
    "release-manager.service": z.string().nullish(),
    "release-manager.version": z.string().nullish(),
    "release-manager.destination": z.string().nullish(),
    "jira.status": z.string().nullish(),
  })
  .loose();

const HitSchema = z.object({ _id: z.string(), _source: SourceSchema }).loose();

export const SearchResponseSchema = z
  .object({ hits: z.object({ hits: z.array(HitSchema) }).loose() })
  .loose();

export type ChangelogHit = z.infer<typeof HitSchema>;

/** One Changelog document Graffiti understands, from Release Manager or a change request. */
export type ChangelogEvent = {
  id: string;
  source: string;
  at: number;
  /** The person who did it, as a username; null for bots and service accounts. */
  username: string | null;
  message: string;
  link: string | null;
  /** Release Manager's: the release, service, version, step reached, and what was done. */
  releaseId: string | null;
  service: string | null;
  version: string | null;
  stage: string | null;
  action: string | null;
  kind: DeployKind;
  ticket: string | null;
  teams: Array<string>;
  /** A change request's: the Backstage component it's filed against, and its status. */
  component: string | null;
  status: string | null;
};

/*
 * Who counts as a person. Release Manager's own steps are signed `Release Manager` or
 * `releasing@`, CI and other automation sign with Access service tokens
 * (`<hex>.access-client-id@example.com`), and a few teams' bots have addresses of their own.
 */
const BOT_ACCOUNTS = new Set(["releasing", "snapstone", "noreply", "no-reply", "jira", "gitlab"]);

const BOT_PATTERN = /access-client-id|(^|[._-])(bot|svc|automation|robot|ci)([._-]|$)|svc[._-]|^_/u;

const USERNAME = /^[a-z0-9][a-z0-9._-]*$/u;

/**
 * The person behind a Changelog actor, as a Graffiti username, or null for anything that isn't a
 * person: bots, service tokens, Release Manager itself. Release Manager signs with an email,
 * Jira with a bare username.
 */
export function personOf(actor: string | null | undefined): string | null {
  const value = actor?.trim().toLowerCase() ?? "";
  const at = value.indexOf("@");
  if (at >= 0 && value.slice(at) !== "@example.com") {
    return null;
  }
  const local = at >= 0 ? value.slice(0, at) : value;
  if (!USERNAME.test(local) || BOT_ACCOUNTS.has(local) || BOT_PATTERN.test(local)) {
    return null;
  }
  return local;
}

/** What a release changes, from the `service_type=` tag Release Manager writes. */
export function kindOf(serviceType: string | null): DeployKind {
  switch (serviceType) {
    case "vkv":
      return "config";
    case "gate":
      return "gate";
    default:
      return "code";
  }
}

function tagValue(tags: ReadonlyArray<string>, name: string): string | null {
  const prefix = `${name}=`;
  const tag = tags.find((value) => value.startsWith(prefix));
  return tag ? tag.slice(prefix.length) || null : null;
}

/** `teams=["cache"]` or `teams=["group:teams/privacy"]`, as slugs. */
function teamsOf(tags: ReadonlyArray<string>): Array<string> {
  const value = tagValue(tags, "teams");
  if (!value) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.flatMap((team) =>
          typeof team === "string" && team.trim()
            ? [team.replace(/^(group:)?(teams\/)?/u, "").toLowerCase()]
            : [],
        )
      : [];
  } catch {
    return [];
  }
}

/** The release's id from its Release Manager link (`…/#/releases/722614`). */
function releaseIdOf(link: string | null | undefined, tags: ReadonlyArray<string>): string | null {
  const fromTag = tagValue(tags, "release_id");
  if (fromTag && /^\d+$/u.test(fromTag)) {
    return fromTag;
  }
  const match = link?.match(/\/releases\/(\d+)/u);
  return match?.[1] ?? null;
}

/** A change request's key from its Jira link (`…/browse/CR-1234567`). */
function ticketOfLink(link: string | null | undefined): string | null {
  return link?.match(/\/browse\/([A-Z][A-Z0-9]+-\d+)/u)?.[1] ?? null;
}

/**
 * The Changelog's documents as events. Release Manager writes one document per owner
 * (`cloudflare`, `jdcloud`) for the same step, so those are kept once. Documents from other
 * sources, and any Graffiti can't date, are left out.
 */
export function parseChangelogHits(hits: ReadonlyArray<ChangelogHit>): Array<ChangelogEvent> {
  const seen = new Set<string>();
  const events: Array<ChangelogEvent> = [];
  for (const hit of hits) {
    const source = hit._source;
    const at = Date.parse(normalizeTimestamp(source.source_timestamp));
    if (!Number.isFinite(at)) {
      continue;
    }
    const tags = source.tags ?? [];
    if (source.event_source === "release-manager") {
      const releaseId = releaseIdOf(source.link, tags);
      const service = source["release-manager.service"]?.trim();
      if (!releaseId || !service) {
        continue;
      }
      const stage = source["release-manager.destination"]?.trim() || null;
      const action = source["release-manager.action"]?.trim() || null;
      const key = `${releaseId}\n${at}\n${action}\n${stage}`;
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      events.push({
        id: hit._id,
        source: "release-manager",
        at,
        username: personOf(source.actor),
        message: source.message?.trim() ?? "",
        link: `${ORIGINS.releaseManager}/#/releases/${releaseId}`,
        releaseId,
        service,
        version: source["release-manager.version"]?.trim() || null,
        stage,
        action,
        kind: kindOf(tagValue(tags, "service_type")),
        ticket: tagValue(tags, "cr"),
        teams: teamsOf(tags),
        component: null,
        status: null,
      });
    } else if (source.event_source === "jira") {
      const ticket = ticketOfLink(source.link);
      if (!ticket) {
        continue;
      }
      const key = `${ticket}\n${at}\n${source["jira.status"]}`;
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      events.push({
        id: hit._id,
        source: "jira",
        at,
        username: personOf(source.actor),
        message: source.message?.trim() ?? "",
        link: new URL(`/browse/${ticket}`, ORIGINS.jira).toString(),
        releaseId: null,
        service: null,
        version: null,
        stage: null,
        action: null,
        kind: "code",
        ticket,
        teams: [],
        component: source.backstage_component?.trim() || null,
        status: source["jira.status"]?.trim() || null,
      });
    }
  }
  return events;
}

/** Jira's `+0000` offsets as JavaScript reads them (`+00:00`). */
function normalizeTimestamp(value: string): string {
  return value.replace(/([+-]\d{2})(\d{2})$/u, "$1:$2");
}

/** A change request Release Manager opened: `Release <service>:<version>`, then any note. */
const RELEASE_REQUEST = /^release\s+(\S+):(\S+)/iu;

/**
 * Release Manager services that change requests among `events` name, beyond `known`: the
 * services a component releases when its catalog entry doesn't say.
 */
export function servicesNamedBy(
  events: ReadonlyArray<ChangelogEvent>,
  known: ReadonlyArray<string>,
): Array<string> {
  const have = new Set(known);
  const found = new Set<string>();
  for (const event of events) {
    const service = event.source === "jira" ? event.message.match(RELEASE_REQUEST)?.[1] : null;
    if (service && !have.has(service)) {
      found.add(service);
    }
  }
  return [...found];
}

/** Change request statuses that mean the release finished. */
const DONE_STATUSES = new Set(["closed", "done", "completed", "resolved"]);

/**
 * What a change request says a release is for. Release Manager's own requests read
 * `Release <service>:<version> (note)`, which says nothing a deploy doesn't, so only the note
 * is kept; a request someone wrote is kept whole, without its `Release ` prefix.
 */
function summaryOf(message: string): string | null {
  const generated = RELEASE_REQUEST.exec(message);
  const text = generated
    ? message
        .slice(generated[0].length)
        .trim()
        .replace(/^\((.*)\)$/su, "$1")
    : message.replace(/^release\s+/iu, "");
  return text.trim() || null;
}

/** One release's steps in the Changelog; a release is only known from a step, so there's one. */
type ReleaseSteps = [ChangelogEvent, ...Array<ChangelogEvent>];

/**
 * Each release's events folded into one deploy, newest first, at most `limit`. Its latest step
 * says where it stands; a change request that closed after it says it finished. People are in
 * the order they first acted, bots left out.
 */
export function groupDeploys(
  events: ReadonlyArray<ChangelogEvent>,
  limit = MAX_DEPLOYS,
): Array<Deploy> {
  const requests = new Map<
    string,
    { summary: string | null; status: string | null; username: string | null; at: number }
  >();
  for (const event of events) {
    if (event.source !== "jira" || !event.ticket) {
      continue;
    }
    const known = requests.get(event.ticket);
    if (!known || event.at > known.at) {
      requests.set(event.ticket, {
        summary: summaryOf(event.message) ?? known?.summary ?? null,
        status: event.status,
        username: event.username ?? known?.username ?? null,
        at: event.at,
      });
    }
  }

  const releases = new Map<string, ReleaseSteps>();
  for (const event of events) {
    if (event.source === "release-manager" && event.releaseId) {
      const list = releases.get(event.releaseId);
      if (list) {
        list.push(event);
      } else {
        releases.set(event.releaseId, [event]);
      }
    }
  }

  const deploys = [...releases].map(([id, steps]): Deploy => {
    const copy: ReleaseSteps = [...steps];
    const ordered = copy.sort((a, b) => a.at - b.at);
    const first = ordered[0];
    const last = ordered.at(-1) ?? first;
    const ticket = latest(ordered, (step) => step.ticket);
    const request = ticket ? requests.get(ticket) : undefined;
    return {
      id,
      service: last.service ?? "",
      kind: last.kind,
      version: latest(ordered, (step) => step.version),
      stage: latest(ordered, (step) => step.stage),
      state: stateOf(last.action, request?.status ?? null),
      ticket,
      summary: request?.summary ?? null,
      people: peopleOf(ordered, request?.username ?? null),
      teams: [...new Set(ordered.flatMap((step) => step.teams))],
      startedAt: first.at,
      at: last.at,
      url: last.link ?? `${ORIGINS.releaseManager}/#/releases/${id}`,
    };
  });
  return deploys.sort((a, b) => b.at - a.at || b.id.localeCompare(a.id)).slice(0, limit);
}

/**
 * The people who moved a release along, in the order they first acted. When automation took
 * every step, its change request's owner, who asked for it, is credited instead.
 */
function peopleOf(steps: ReadonlyArray<ChangelogEvent>, requester: string | null): Array<string> {
  const people = [...new Set(steps.flatMap((step) => (step.username ? [step.username] : [])))];
  return people.length > 0 || !requester ? people : [requester];
}

/** The last value `pick` finds among `steps`, oldest first; null when none has one. */
function latest(
  steps: ReadonlyArray<ChangelogEvent>,
  pick: (step: ChangelogEvent) => string | null,
): string | null {
  for (const step of steps.toReversed()) {
    const value = pick(step);
    if (value) {
      return value;
    }
  }
  return null;
}

function stateOf(action: string | null, requestStatus: string | null): DeployState {
  if (action === "abandoned") {
    return "abandoned";
  }
  if (action?.startsWith("reverted")) {
    return "reverted";
  }
  return requestStatus && DONE_STATUSES.has(requestStatus.toLowerCase()) ? "done" : "rolling";
}

/** Most parts of a stage a line spells out before saying how many more. */
const STAGE_PARTS = 3;

/**
 * A stage as people read it: a number is a percentage of traffic (`25` → `25%`), and a list of
 * colos and tiers is cut to its first few (`dog, pig, vet +1`).
 */
export function stageLabel(stage: string | null): string | null {
  if (!stage) {
    return null;
  }
  const parts = stage
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => (/^\d+(\.\d+)?$/u.test(part) ? `${part}%` : part));
  if (parts.length === 0) {
    return null;
  }
  const shown = parts.slice(0, STAGE_PARTS).join(", ");
  return parts.length > STAGE_PARTS ? `${shown} +${parts.length - STAGE_PARTS}` : shown;
}

/** A version as a line shows it: hashes and ids cut to eight characters. */
export function versionLabel(version: string | null): string | null {
  if (!version) {
    return null;
  }
  if (/^[0-9a-f]{12,}$/iu.test(version) || /^[0-9a-f]{8}-[0-9a-f-]{27}$/iu.test(version)) {
    return version.slice(0, 8);
  }
  return version;
}

/** What was deployed and how far, for a feed line's target: `pingora-origin 2026.12.6 to RoW`. */
export function deployTarget(deploy: Pick<Deploy, "service" | "version" | "stage" | "state">) {
  const version = versionLabel(deploy.version);
  const stage = deploy.state === "abandoned" ? null : stageLabel(deploy.stage);
  return [deploy.service, version, stage ? `to ${stage}` : null].filter(Boolean).join(" ");
}

/**
 * Deploys of any of `services` that were moving within `beforeMs` before `at` (or `afterMs`
 * after it), closest first: what changed around the time a service's state did, for Status.
 * A deploy counts from its first step to its latest.
 */
export function deploysNear(
  deploys: ReadonlyArray<Deploy>,
  services: ReadonlyArray<string>,
  at: number,
  { beforeMs = 60 * 60_000, afterMs = 5 * 60_000 }: { beforeMs?: number; afterMs?: number } = {},
): Array<Deploy> {
  const wanted = new Set(services.map((service) => service.toLowerCase()));
  const from = at - beforeMs;
  const to = at + afterMs;
  const distance = (deploy: Deploy) =>
    deploy.at < at ? at - deploy.at : deploy.startedAt > at ? deploy.startedAt - at : 0;
  return deploys
    .filter(
      (deploy) =>
        wanted.has(deploy.service.toLowerCase()) && deploy.at >= from && deploy.startedAt <= to,
    )
    .sort((a, b) => distance(a) - distance(b));
}

/*
 * Searches. Every one reads only Release Manager's and change requests' documents, newest
 * first, with just the fields above.
 */

const FIELDS = Object.keys(SourceSchema.shape);

/** One Elasticsearch search as Graffiti sends it to the Changelog. */
export type ChangelogSearch = {
  size: number;
  sort: Array<Record<string, "asc" | "desc">>;
  _source: Array<string>;
  collapse?: { field: string };
  query: {
    bool: {
      filter?: Array<JsonObject>;
      should?: Array<JsonObject>;
      must_not?: Array<JsonObject>;
      minimum_should_match?: number;
    };
  };
};

/** A filter that keeps only people's documents: a Cloudflare address that isn't a bot's. */
const PEOPLE_FILTER: JsonObject = { wildcard: { actor: "*@example.com" } };

const NOT_BOTS: Array<JsonObject> = [
  { wildcard: { actor: "*access-client-id*" } },
  { terms: { actor: [...BOT_ACCOUNTS].map((name) => `${name}@example.com`) } },
];

function since(now: number, windowMs: number) {
  return { range: { source_timestamp: { gte: new Date(now - windowMs).toISOString() } } };
}

/** Release Manager steps people took across Cloudflare in the window: who's shipping what. */
export function companySearch(now: number): ChangelogSearch {
  return {
    size: MAX_EVENTS,
    sort: [{ source_timestamp: "desc" }],
    _source: FIELDS,
    query: {
      bool: {
        filter: [
          { term: { event_source: "release-manager" } },
          since(now, COMPANY_WINDOW_MS),
          PEOPLE_FILTER,
        ],
        must_not: NOT_BOTS,
      },
    },
  };
}

/** What a set of services did in the window: their releases' steps, and their change requests. */
export function scopedSearch(
  scope: { services: ReadonlyArray<string>; components: ReadonlyArray<string> },
  now: number,
): ChangelogSearch {
  const should: Array<JsonObject> = [];
  if (scope.services.length > 0) {
    should.push({
      bool: {
        filter: [
          { term: { event_source: "release-manager" } },
          { terms: { "release-manager.service": [...scope.services] } },
        ],
      },
    });
  }
  if (scope.components.length > 0) {
    should.push({
      bool: {
        filter: [
          { term: { event_source: "jira" } },
          { terms: { backstage_component: [...scope.components] } },
        ],
      },
    });
  }
  return {
    size: MAX_EVENTS,
    sort: [{ source_timestamp: "desc" }],
    _source: FIELDS,
    query: {
      bool: {
        filter: [since(now, SCOPED_WINDOW_MS)],
        should,
        minimum_should_match: 1,
      },
    },
  };
}

/**
 * For the company-wide list, after the people's steps are found: each release's latest step,
 * whoever took it (Release Manager often takes the last ones itself), and each change request's
 * latest state, which says what the release is for and whether it finished. Separate searches,
 * since the cluster's proxy refuses `_msearch`.
 */
export function followUpSearches(
  releaseIds: ReadonlyArray<string>,
  tickets: ReadonlyArray<string>,
): Array<ChangelogSearch> {
  const searches: Array<ChangelogSearch> = [];
  if (releaseIds.length > 0) {
    searches.push({
      size: releaseIds.length,
      sort: [{ source_timestamp: "desc" }],
      _source: FIELDS,
      collapse: { field: "link" },
      query: {
        bool: {
          filter: [
            { term: { event_source: "release-manager" } },
            {
              terms: {
                link: releaseIds.map((id) => `${ORIGINS.releaseManager}/#/releases/${id}`),
              },
            },
          ],
        },
      },
    });
  }
  if (tickets.length > 0) {
    searches.push({
      size: tickets.length,
      sort: [{ source_timestamp: "desc" }],
      _source: FIELDS,
      collapse: { field: "link" },
      query: {
        bool: {
          filter: [
            { term: { event_source: "jira" } },
            {
              terms: {
                link: tickets.map((ticket) =>
                  new URL(`/browse/${ticket}`, ORIGINS.jira).toString(),
                ),
              },
            },
          ],
        },
      },
    });
  }
  return searches;
}

/** Most characters of a search Graffiti sends on; longer ones are cut. */
const MAX_QUERY = 100;

/**
 * Release Manager services whose name starts with or contains `query`, or that released a
 * version named `query`, in the last month: each service's latest step, newest first.
 */
export function serviceSearch(query: string, now: number, limit: number): ChangelogSearch {
  const text = query.trim().toLowerCase().slice(0, MAX_QUERY);
  const escaped = text.replaceAll(/[\\*?]/gu, (character) => `\\${character}`);
  const matches: Array<JsonObject> = [
    { prefix: { "release-manager.service": text } },
    { term: { "release-manager.version": query.trim().slice(0, MAX_QUERY) } },
  ];
  if (text.length >= 3) {
    matches.push({ wildcard: { "release-manager.service": `*${escaped}*` } });
  }
  return {
    size: limit,
    sort: [{ source_timestamp: "desc" }],
    _source: FIELDS,
    collapse: { field: "release-manager.service" },
    query: {
      bool: {
        filter: [
          { term: { event_source: "release-manager" } },
          since(now, SCOPED_WINDOW_MS),
          { bool: { should: matches, minimum_should_match: 1 } },
        ],
      },
    },
  };
}

/** How the Changelog names a person: by their email, or for some sources by their username. */
function actorsFor(usernames: ReadonlyArray<string>): Array<string> {
  return usernames.flatMap((username) => {
    const name = username.toLowerCase();
    return [name, `${name}@example.com`];
  });
}

/** The steps `username` took in Release Manager over the last month: the releases they moved. */
export function personSearch(username: string, now: number): ChangelogSearch {
  return {
    size: MAX_EVENTS,
    sort: [{ source_timestamp: "desc" }],
    _source: FIELDS,
    query: {
      bool: {
        filter: [
          { term: { event_source: "release-manager" } },
          since(now, SCOPED_WINDOW_MS),
          { terms: { actor: actorsFor([username]) } },
        ],
      },
    },
  };
}

/**
 * Each of `usernames`' latest change of any kind over the last month, one per actor, so search
 * lists only people who changed something.
 */
export function latestByPeopleSearch(
  usernames: ReadonlyArray<string>,
  now: number,
): ChangelogSearch {
  const actors = actorsFor(usernames);
  return {
    size: actors.length,
    sort: [{ source_timestamp: "desc" }],
    _source: FIELDS,
    collapse: { field: "actor" },
    query: { bool: { filter: [since(now, SCOPED_WINDOW_MS), { terms: { actor: actors } }] } },
  };
}

const TICKET_KEY = /^([a-z][a-z0-9]+)-(\d+)$/iu;

/** The Jira key a search is for (`CR-1234567`, `cr-1234567`), upper-cased; null for other words. */
export function ticketKeyOf(query: string): string | null {
  const match = query.trim().match(TICKET_KEY);
  return match ? `${match[1]?.toUpperCase()}-${match[2]}` : null;
}

/**
 * Everything under one change request over the last month: the steps of the releases it covers
 * (Release Manager tags each with `cr=<key>`), and the request's own latest state.
 */
export function ticketSearch(ticket: string, now: number): ChangelogSearch {
  return {
    size: MAX_EVENTS,
    sort: [{ source_timestamp: "desc" }],
    _source: FIELDS,
    query: {
      bool: {
        filter: [
          since(now, SCOPED_WINDOW_MS),
          {
            bool: {
              should: [
                {
                  bool: {
                    filter: [
                      { term: { event_source: "release-manager" } },
                      // A phrase, so it matches whether `tags` is kept as keywords or as text.
                      { match_phrase: { tags: `cr=${ticket}` } },
                    ],
                  },
                },
                {
                  bool: {
                    filter: [
                      { term: { event_source: "jira" } },
                      { term: { link: new URL(`/browse/${ticket}`, ORIGINS.jira).toString() } },
                    ],
                  },
                },
              ],
              minimum_should_match: 1,
            },
          },
        ],
      },
    },
  };
}

/** Each person among `hits`' actors with the time of their latest change, newest first. */
export function latestByPerson(
  hits: ReadonlyArray<ChangelogHit>,
): Array<{ username: string; at: number }> {
  const latest = new Map<string, number>();
  for (const hit of hits) {
    const username = personOf(hit._source.actor);
    const at = Date.parse(normalizeTimestamp(hit._source.source_timestamp));
    if (username && Number.isFinite(at) && at > (latest.get(username) ?? 0)) {
      latest.set(username, at);
    }
  }
  return [...latest]
    .map(([username, at]) => ({ username, at }))
    .sort((a, b) => b.at - a.at || a.username.localeCompare(b.username));
}
