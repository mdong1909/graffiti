/**
 * The event log's filters as people type them, in cfi and the audit page's address: a person
 * (`jdoe`, `~jdoe` or an email), an object (`emoji/<id>`), a scope (`project:<id>`) and how far
 * back (`7d`, `12h`, a date). Plain functions for browser and worker.
 */

const DURATION_MS = { m: 60_000, h: 3_600_000, d: 86_400_000, w: 604_800_000 } as const;

/** A person's email from their username (with or without `~`) or their email; null if neither. */
export function parsePersonFilter(value: string): string | null {
  const trimmed = value.trim().toLowerCase().replace(/^~/, "");
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return trimmed;
  }
  return /^[a-z0-9._-]+$/.test(trimmed) ? `${trimmed}@example.com` : null;
}

/** `emoji/<id>` as a type and id; null for anything else. */
export function parseObjectFilter(value: string): { type: string; id: string } | null {
  const match = /^([a-z][a-z0-9_-]*)\/(\S+)$/.exec(value.trim());
  return match ? { type: match[1] ?? "", id: match[2] ?? "" } : null;
}

/** A scope as the event log records it, `<kind>:<id>` (`project:vite`); null for anything else. */
export function parseScopeFilter(value: string): string | null {
  const trimmed = value.trim();
  return /^[a-z][a-z0-9_-]*:\S+$/.test(trimmed) ? trimmed : null;
}

/** The moment `30m`, `12h`, `7d` or `2w` before `now`, or a date or time; null if neither. */
export function parseSinceFilter(value: string, now: number): number | null {
  const trimmed = value.trim().toLowerCase();
  const duration = /^(\d+)([mhdw])$/.exec(trimmed);
  const unit = duration?.[2];
  if (duration && (unit === "m" || unit === "h" || unit === "d" || unit === "w")) {
    return now - Number(duration[1]) * DURATION_MS[unit];
  }
  if (!/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return null;
  }
  const at = Date.parse(trimmed);
  return Number.isNaN(at) ? null : at;
}

/** A page's cursor as text, `<at>.<id>`, and back. */
export function formatCursor(cursor: { at: number; id: string }): string {
  return `${cursor.at}.${cursor.id}`;
}

export function parseCursor(value: string): { at: number; id: string } | null {
  const match = /^(\d+)\.(\S+)$/.exec(value.trim());
  return match ? { at: Number(match[1]), id: match[2] ?? "" } : null;
}

/** The audit log's filter as typed, each field as people write it. */
export interface AuditFilter {
  person: string | null;
  subject: string | null;
  object: string | null;
  /** The scope events were recorded in (`project:vite`), as the app's `createEventLog` names it. */
  scope: string | null;
  /** Each a kind (`emoji.hidden`), or its first word for every kind that starts with it (`emoji`). */
  kinds: Array<string>;
  visibilities: Array<string>;
  since: string | null;
  before: string | null;
}

/** How many events the audit log shows at a time; its placeholder draws as many rows. */
export const AUDIT_PAGE_SIZE = 50;

export const EMPTY_AUDIT_FILTER: AuditFilter = {
  person: null,
  subject: null,
  object: null,
  scope: null,
  kinds: [],
  visibilities: [],
  since: null,
  before: null,
};

/** The windows the audit page offers, newest first: a day, a week and a month. */
export const AUDIT_WINDOWS = ["1d", "7d", "30d"] as const;
export type AuditWindow = (typeof AUDIT_WINDOWS)[number];

/** The window the audit page opens on when its address names none. */
export const AUDIT_DEFAULT_WINDOW: AuditWindow = "7d";

/**
 * One object's whole history, as `since`. The page offers it only for a filter that names an
 * object: that reads an index, where the whole log would be a scan that grows for good.
 */
export const AUDIT_ANY_TIME = "any";

/**
 * The filter the audit page shows for the query in its address: as typed, and when it names no
 * window, all of an object's history, or the last week of everything else. The page's request
 * reads the same, so the page and its record agree.
 */
export function auditPageFilter(query: string): AuditFilter {
  const filter = parseAuditFilter(query);
  return {
    ...filter,
    since: filter.since ?? (filter.object === null ? AUDIT_DEFAULT_WINDOW : AUDIT_ANY_TIME),
  };
}

/**
 * A filter as one query string in a fixed order, so the same filter is always the same fate
 * record and the same address: `person=jdoe&kind=emoji.hidden&since=7d`.
 */
export function auditQuery(filter: AuditFilter): string {
  const params = new URLSearchParams();
  const one = (key: string, value: string | null) => {
    const trimmed = value?.trim();
    if (trimmed) {
      params.append(key, trimmed);
    }
  };
  one("person", filter.person);
  one("subject", filter.subject);
  one("object", filter.object);
  one("scope", filter.scope);
  [...new Set(filter.kinds)].sort().forEach((kind) => one("kind", kind));
  [...new Set(filter.visibilities)].sort().forEach((value) => one("visibility", value));
  one("since", filter.since);
  one("before", filter.before);
  return params.toString();
}

/**
 * The fate record for a filter: its query string behind `audit?`, so the empty filter has an id
 * too, and any way of writing a filter is the same record.
 */
export function auditRecordId(filter: AuditFilter): string {
  return `audit?${auditQuery(filter)}`;
}

/** Whether `asked`, one of a filter's `kinds`, takes in the event kind `kind`. */
export function auditKindMatches(asked: string, kind: string): boolean {
  return kind === asked || kind.startsWith(`${asked}.`);
}

/** What a recorded event says about itself that a filter can match. */
export interface FilterableEvent {
  kind: string;
  visibility: string;
  actorEmail: string | null;
  subjectEmail: string | null;
  objectType: string;
  objectId: string;
}

/** A person as each way the audit page's filter takes them: email, username, and `~username`. */
function personFilters(email: string | null): Array<string> {
  if (!email) {
    return [];
  }
  const lower = email.toLowerCase();
  const username = lower.endsWith("@example.com") ? lower.slice(0, -"@example.com".length) : null;
  return username ? [lower, username, `~${username}`] : [lower];
}

/**
 * The audit log records an event may have joined, for telling open audit pages: the whole log,
 * and each filter on one field it matches (its person, subject, object, kind or the kind's first
 * word, or visibility), each with no window and with each window the page offers for it, since an
 * event just recorded is in all of them. Filters that combine fields, or narrow to a time typed into the
 * address, wait for a refetch.
 */
export function auditRecordIdsFor(event: FilterableEvent): Array<string> {
  const filters: Array<Partial<AuditFilter>> = [
    {},
    ...personFilters(event.actorEmail).map((person) => ({ person })),
    ...personFilters(event.subjectEmail).map((subject) => ({ subject })),
    { object: `${event.objectType}/${event.objectId}` },
    { kinds: [event.kind] },
    { kinds: [event.kind.split(".")[0] ?? event.kind] },
    { visibilities: [event.visibility] },
  ];
  return filters.flatMap((filter) =>
    [null, ...AUDIT_WINDOWS, ...(filter.object ? [AUDIT_ANY_TIME] : [])].map((since) =>
      auditRecordId({ ...EMPTY_AUDIT_FILTER, ...filter, since }),
    ),
  );
}

/** The filter a record id stands for, or null when it isn't one `auditRecordId` writes. */
export function auditRecordFilter(id: string): AuditFilter | null {
  if (id.length > 1000 || !id.startsWith("audit?")) {
    return null;
  }
  const filter = parseAuditFilter(id.slice("audit?".length));
  return auditRecordId(filter) === id ? filter : null;
}

export function parseAuditFilter(query: string): AuditFilter {
  const params = new URLSearchParams(query);
  return {
    person: params.get("person"),
    subject: params.get("subject"),
    object: params.get("object"),
    scope: params.get("scope"),
    kinds: params.getAll("kind"),
    visibilities: params.getAll("visibility"),
    since: params.get("since"),
    before: params.get("before"),
  };
}

/**
 * A page of the audit log: the events matching a filter, newest first, as the app shows them
 * (`toEvent`). `allowed: false`, with nothing else, for anyone who may not read the log.
 */
export interface AuditPage<Event> {
  allowed: boolean;
  events: Array<Event>;
  /** The cursor of the next page, for the filter's `before`, or null at the end. */
  next: string | null;
  /** Every kind the log knows, for the filter's picker. */
  kinds: Array<string>;
  /** Filter fields left out because they didn't parse, by name (`person`, `since`). */
  ignored: Array<string>;
}

/**
 * How many events of each kind match a filter, a step at a time from its start (`since`, or a
 * week back) until now, for the chart above the log: an hour a step over a day, two over a week,
 * twelve over a month, and a day beyond.
 */
export interface AuditChart {
  /** Ms since the epoch. */
  from: number;
  /** Ms a step. */
  step: number;
  /** Each kind with any, its count for each step, oldest first. */
  counts: Record<string, Array<number>>;
}
