import { z } from "zod";

import { feedbackReportSchema } from "../feedback/feedback.ts";
import { LINE_ACTOR, LINE_TARGET } from "../lines/lineSentence.ts";
import { ROW_STATUS_KINDS } from "../rowStatuses.ts";
import type { Notification, NotificationThing, WaitingThing } from "../shell/notifications.ts";

/**
 * What Graffiti and an internal app say to each other, server to server, never from a browser:
 * the routes each side serves, the shape of every body, and the rule for an app's thing keys.
 * Both sides import it, so no path or shape is written twice.
 *
 * - **Graffiti reads the app's inbox**, at the app's `APP_PATHS`: its items and asks with titles,
 *   only in the viewer's own request, and a count by email when no one is there.
 * - **The app pings Graffiti** at `GRAFFITI_PATHS.changed` with the emails whose items changed, and
 *   nothing else, so their bells refetch.
 * - **The app sends feedback** onto Graffiti's board at `GRAFFITI_PATHS.feedback`, for the person
 *   whose request it is.
 */

/** Graffiti's Void project, the name an app calls it by and lists it under. */
export const GRAFFITI_APP = "graffiti";

/**
 * Graffiti's origin in production: the only origin an app sends a person's Graffiti token to, as
 * its Access service's `origin`, while apps call each other with stored tokens
 * (VOID-WORKAROUND(app-to-app)).
 */
export const GRAFFITI_ORIGIN = "https://graffiti.apps.example.com";

/** Graffiti's name, for an app that lists it among the services it calls. */
export const GRAFFITI_NAME = "Graffiti";

/** The routes an app serves for Graffiti (`defineGraffitiInbox` serves all three). */
export const APP_PATHS = {
  /** `GET ?since=<ms>`: the viewer's items and asks, with titles. Needs a person. */
  inbox: "/api/graffiti/inbox",
  /** `POST`: the viewer marked these things read or archived in Graffiti. Needs a person. */
  seen: "/api/graffiti/inbox/seen",
  /** `GET ?for=<email>`: how many are unread and waiting, and nothing more. No person. */
  count: "/api/graffiti/inbox/count",
} as const;

/** The routes Graffiti serves for apps. */
export const GRAFFITI_PATHS = {
  /** `POST`: these people's items changed. No person, and no content. */
  changed: "/api/apps/changed",
  /** `POST`: whether the person is online or idle in the app, for Graffiti's online room. */
  presence: "/api/apps/presence",
  /** `POST`: a feedback report, for the person whose request it is. */
  feedback: "/api/apps/feedback",
  /**
   * `POST`: one file of a sent report as the body, its `name` in the query and `screenshot=1` for
   * one, while its sender may still add files.
   */
  feedbackFile: (id: string) => `/api/apps/feedback/${encodeURIComponent(id)}`,
} as const;

/** An app's item as it sends it, without `source`, which Graffiti sets to the app's id itself. */
export type AppNotification = Omit<Notification, "source">;
/** An app's ask as it sends it, without `source`. */
export type AppWaitingThing = Omit<WaitingThing, "source">;

/** Whether `key` (a thing key or an item ID) sits under the app's id: `bastion:thread:t-1`. */
export function isAppKey(app: string, key: string): boolean {
  return key.startsWith(`${app}:`) && key.length > app.length + 1;
}

/**
 * How long each string in an inbox response may be, and how many items and asks it may hold.
 * Display text over its limit (`title`, `actorName`, `sentence`, `target`, `excerpt`) is clipped
 * to it, ending in "…". Identifiers and URLs aren't clipped, since a clipped key names another
 * thing and a clipped URL breaks, so one over its limit drops its item.
 */
export const INBOX_LIMITS = {
  id: 300,
  key: 300,
  kind: 100,
  thingId: 200,
  title: 300,
  url: 2000,
  actorName: 200,
  username: 100,
  email: 320,
  sentence: 500,
  target: 500,
  excerpt: 1000,
  items: 200,
  waiting: 200,
} as const;

/** `value` cut to `max` characters, ending in "…", or as it is when it fits. */
export function clipText(value: string, max: number): string {
  if (value.length <= max) {
    return value;
  }
  // Never end on half of a surrogate pair.
  return `${value.slice(0, max - 1).replace(/[\uD800-\uDBFF]$/, "")}…`;
}

const text = (max: number) => z.string().max(max);

/** Display text, clipped to `max` rather than refused. */
const shown = (max: number) =>
  z.preprocess(
    (value) => (typeof value === "string" ? clipText(value, max) : value),
    z.string().max(max),
  );

const thingSchema = z.object({
  key: text(INBOX_LIMITS.key),
  kind: text(INBOX_LIMITS.kind),
  id: text(INBOX_LIMITS.thingId),
  title: shown(INBOX_LIMITS.title).nullable(),
  url: text(INBOX_LIMITS.url),
}) satisfies z.ZodType<NotificationThing>;

const itemSchema = z.object({
  id: text(INBOX_LIMITS.id),
  actor: z
    .object({
      name: shown(INBOX_LIMITS.actorName),
      username: text(INBOX_LIMITS.username).nullable(),
      email: text(INBOX_LIMITS.email).nullable(),
    })
    .nullable(),
  sentence: shown(INBOX_LIMITS.sentence),
  target: shown(INBOX_LIMITS.target),
  excerpt: shown(INBOX_LIMITS.excerpt).nullable(),
  at: z.number().int().nonnegative(),
  url: text(INBOX_LIMITS.url),
  thing: thingSchema.nullable().optional(),
  read: z.boolean().optional(),
});

/** An item from before items carried a `sentence`. */
const verbItemSchema = z.looseObject({ sentence: z.undefined().optional(), verb: z.string() });

/**
 * One item in the app's `inbox` response. One with a `verb` in place of its `sentence` is from
 * before: read after the actor's name, or empty when the target is the whole sentence. Read only
 * `itemSchema` once Bastion is deployed sending sentences.
 */
export const appNotificationSchema = z.preprocess((item) => {
  const { data } = verbItemSchema.safeParse(item);
  return data
    ? { ...data, sentence: data.verb ? `${LINE_ACTOR} ${data.verb} ${LINE_TARGET}` : LINE_TARGET }
    : item;
}, itemSchema);

/** One ask in the app's `inbox` response. */
export const appWaitingSchema = z.object({
  thing: thingSchema,
  ask: z.enum(ROW_STATUS_KINDS),
  at: z.number().int().nonnegative().nullable(),
});

/** The app's `inbox` response, once read with `readInboxResponse`. */
export const inboxResponseSchema = z.object({
  items: z.array(appNotificationSchema).max(INBOX_LIMITS.items),
  waiting: z.array(appWaitingSchema).max(INBOX_LIMITS.waiting),
});
export type InboxResponse = z.infer<typeof inboxResponseSchema>;

/** An item or ask `readInboxResponse` left out: its ID or thing key when it had one, and why. */
export interface InboxDrop {
  id: string | null;
  problem: string;
}

/** An app's inbox response, read item by item. */
export interface InboxRead {
  response: InboxResponse;
  dropped: Array<InboxDrop>;
}

const envelopeSchema = z.object({ items: z.array(z.unknown()), waiting: z.array(z.unknown()) });

/** What an unparsed item or ask may carry to name it in a log: its ID, or its thing's key. */
const namedSchema = z.object({
  id: z.string().optional(),
  thing: z.object({ key: z.string() }).optional(),
});

/** The ID or thing key an unparsed item or ask carries, to name it in a log. */
function idOf(raw: unknown): string | null {
  const named = namedSchema.safeParse(raw);
  const id = named.success ? (named.data.id ?? named.data.thing?.key) : undefined;
  return id === undefined ? null : clipText(id, INBOX_LIMITS.id);
}

/** Each entry of `raw` that `schema` and the app's keys accept; the rest go to `dropped`. */
function readEach<T>(
  raw: ReadonlyArray<unknown>,
  schema: z.ZodType<T>,
  keys: (entry: T) => ReadonlyArray<string>,
  app: string,
  limit: number,
  dropped: Array<InboxDrop>,
): Array<T> {
  if (raw.length > limit) {
    dropped.push({ id: null, problem: `${raw.length - limit} over the limit of ${limit}` });
  }
  return raw.slice(0, limit).flatMap((entry) => {
    const parsed = schema.safeParse(entry);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      dropped.push({ id: idOf(entry), problem: `${issue?.path.join(".")}: ${issue?.message}` });
      return [];
    }
    const foreign = keys(parsed.data).find((key) => !isAppKey(app, key));
    if (foreign !== undefined) {
      dropped.push({ id: idOf(entry), problem: `${foreign} isn’t under "${app}:"` });
      return [];
    }
    return [parsed.data];
  });
}

/**
 * Reads `app`'s inbox response item by item, so one bad item never empties a person's inbox:
 * display text over its limit is clipped (`INBOX_LIMITS`), and an item or ask that's otherwise
 * invalid, or whose ID or thing key isn't under the app's id, is dropped and listed in
 * `dropped` by its ID, never its text. Null only when the response isn't `{ items, waiting }`.
 * Both sides read with it: the app before it answers, and Graffiti when the answer arrives.
 */
export function readInboxResponse(app: string, raw: unknown): InboxRead | null {
  const envelope = envelopeSchema.safeParse(raw);
  if (!envelope.success) {
    return null;
  }
  const dropped: Array<InboxDrop> = [];
  const items = readEach(
    envelope.data.items,
    appNotificationSchema,
    (item) => [item.id, ...(item.thing ? [item.thing.key] : [])],
    app,
    INBOX_LIMITS.items,
    dropped,
  );
  const waiting = readEach(
    envelope.data.waiting,
    appWaitingSchema,
    (ask) => [ask.thing.key],
    app,
    INBOX_LIMITS.waiting,
    dropped,
  );
  return { response: { items, waiting }, dropped };
}

/**
 * Graffiti's CLI API, which an app reads as a person with their Graffiti token (`cfi`'s routes,
 * `/api/cli/<command>`): the commands an app reads, and the parts of each answer it reads. Graffiti
 * returns more; an app reads only these, so a field Graffiti adds never breaks one.
 */
/**
 * The header a caller sends on a Graffiti command, set to `everyone`, for an answer that's the same
 * for anyone who passes Access: Graffiti runs only `everyone` commands that way, as no particular
 * person, and refuses the rest with a 403. Without it, a command reads as the caller.
 */
export const GRAFFITI_AUDIENCE_HEADER = "Graffiti-Audience";

export const GRAFFITI_COMMANDS = {
  /** The person's Inbox: what waits on them and what's new, each row a thing with its items. */
  inbox: "/api/cli/inbox",
  /** Every service Graffiti reads, and where each stands for the person. */
  integrations: "/api/cli/integrations",
} as const;

const graffitiInboxRowSchema = z.object({
  key: z.string(),
  /** The Graffiti tool it's from, by id: `jira`, `people`. Never an outside app's. */
  tool: z.string(),
  title: z.string().nullable(),
  /** The thing's own page. */
  url: z.string(),
  /** The row in Graffiti's Inbox. */
  inboxUrl: z.string(),
  unread: z.boolean(),
  /** What it waits on the person for (`review`, `assigned`), or null for an update. */
  waiting: z.string().nullable(),
  at: z.number().nullable(),
  items: z.array(
    z.object({
      id: z.string(),
      at: z.number(),
      /** The item as one sentence: "Ana commented on VITE-4821". */
      text: z.string(),
      actor: z.object({ name: z.string(), username: z.string().nullable() }).nullable(),
    }),
  ),
});

/** What an app reads of Graffiti's `inbox` command. */
export const graffitiInboxCommandSchema = z.object({
  url: z.string(),
  waiting: z.array(graffitiInboxRowSchema),
  updates: z.array(graffitiInboxRowSchema),
  /** Tools Graffiti couldn't read just now. */
  unavailable: z.array(z.string()),
});
export type GraffitiInboxCommand = z.infer<typeof graffitiInboxCommandSchema>;
export type GraffitiInboxRow = z.infer<typeof graffitiInboxRowSchema>;

/** What an app reads of Graffiti's `integrations` command. */
export const graffitiIntegrationsCommandSchema = z.object({
  url: z.string(),
  integrations: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      /** Its color, a Mantine color name. */
      color: z.string(),
      /** `connected`, `works`, `connect`, `optional`, `lapsed`, or `unavailable`. */
      state: z.string(),
      /** Its page on Graffiti's Integrations. */
      url: z.string(),
    }),
  ),
});
export type GraffitiIntegrationsCommand = z.infer<typeof graffitiIntegrationsCommandSchema>;

/** The body Graffiti posts to the app's `seen`: thing keys, never titles. */
export const seenRequestSchema = z.object({
  things: z.array(text(INBOX_LIMITS.key)).min(1).max(100),
});

/** The app's `count` response: numbers only. */
export const countResponseSchema = z.object({
  unread: z.number().int().nonnegative(),
  waiting: z.number().int().nonnegative(),
});
export type InboxCount = z.infer<typeof countResponseSchema>;

/** The body an app posts to Graffiti's `changed`: emails only. */
export const changedRequestSchema = z.object({
  emails: z.array(z.string().trim().toLowerCase().email()).min(1).max(500),
});

/**
 * The body an app posts to Graffiti's `presence`, as the person: the app's id, and whether they're
 * online or idle there, or have left. Nothing about what they're doing. Said again while they
 * stay online (`ELSEWHERE_REPORT_EVERY_MS` in `@graffiti/shared/presence/online.ts`), since Graffiti
 * lets it lapse after `ELSEWHERE_TTL_MS`.
 */
export const presenceRequestSchema = z.object({
  app: z.string().min(1).max(64),
  status: z.enum(["online", "idle", "offline"]),
});
export type PresenceRequest = z.infer<typeof presenceRequestSchema>;

/** The body an app posts to Graffiti's `feedback`: the composer's report as it sent it. */
export const feedbackRequestSchema = feedbackReportSchema;

/** Graffiti's answer to `feedback`: where the report went on its board. */
export { feedbackReceiptSchema } from "../feedback/feedback.ts";
