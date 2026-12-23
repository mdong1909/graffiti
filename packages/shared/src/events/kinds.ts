import type { z } from "zod";

/**
 * Who may read an event. `public`: anyone signed in. `private`: the person who did it, and
 * admins, never the person it was done to (a report stays hidden from the uploader).
 * `involved`: the person who did it, the person it was done to (`subjectEmail`), and admins,
 * for an admin acting on someone's things in the open. `admins`: admins only, never the person
 * it was done to. Decided when the event is written and never widened afterwards.
 */
export type EventVisibility = "public" | "private" | "involved" | "admins";

export const VISIBILITIES: ReadonlyArray<EventVisibility> = [
  "public",
  "private",
  "involved",
  "admins",
];

/** `audit` rows are kept for good; `activity` rows may be pruned after the app's retention. */
export type EventRetention = "audit" | "activity";

/** Who a kind's bell items go to, besides nobody. */
export type NotifyTarget = "subject" | "actor" | "admins";

/**
 * An event as one line, the shape activity feeds and notification bells draw: a translated
 * sentence with `{actor}` and `{target}` where who did it and what it was done to go
 * (`@graffiti/shared/lines/lineSentence.ts`), with the target opening `href`.
 */
export interface EventLine {
  /** "{actor} approved {target}"; with no `{actor}`, a sentence of its own. */
  sentence: string;
  /** The sentence without who did it, for a list of the actor's own lines ("Renamed {target}"). */
  own?: string | undefined;
  target: string;
  href?: string | null | undefined;
  /**
   * A line of what was said with it, like an admin's note, shown under it in the bell. A line
   * reaches everyone who can see the event, so `describeForSubject` must only put here what the
   * subject may read: a report's note, say, never goes in a subject's line.
   */
  excerpt?: string | null | undefined;
}

/** What `describe` is given: the event's data, upgraded to the kind's latest version. */
export interface DescribeInput<Data> {
  data: Data;
  object: { type: string; id: string };
  actorName: string | null;
}

/**
 * An earlier payload version, and how to turn it into the next one: made by `previousVersion`,
 * which checks the stored data against its schema before upgrading it.
 */
export interface PreviousVersion {
  step: (data: unknown) => object | null;
}

/** Version n of a payload, and how to turn it into version n + 1. */
export function previousVersion<Schema extends z.ZodType>(
  schema: Schema,
  upgrade: (data: z.infer<Schema>) => object,
): PreviousVersion {
  return {
    step: (data) => {
      const parsed = schema.safeParse(data);
      return parsed.success ? upgrade(parsed.data) : null;
    },
  };
}

export interface LoggedEventKind<Data = unknown, Fixed extends EventVisibility = EventVisibility> {
  /** The latest payload. Its version is `previous.length + 1`. */
  data: z.ZodType<Data>;
  /** Every earlier payload, oldest first: `previous[0]` is version 1. Never remove one. */
  previous?: ReadonlyArray<PreviousVersion> | undefined;
  /**
   * A fixed visibility, or one worked out from the data when it's written. An `involved` event
   * needs a `subjectEmail`, or nobody but its actor and admins could read it.
   */
  visibility: Fixed | ((data: Data) => EventVisibility);
  retention: EventRetention;
  /** Listed on the actor's profile. Only sensible for public kinds. */
  profile?: boolean | undefined;
  notify?: ReadonlyArray<NotifyTarget> | undefined;
  describe: (input: DescribeInput<Data>) => EventLine;
  /**
   * The line the person whose thing it was sees. For an `admins` event it never names the
   * actor ("Your emoji {target} was hidden by an admin"), and without it the subject sees
   * nothing. For an `involved` event it names them ("{actor} set your profile emoji to {target}").
   */
  describeForSubject?: ((input: DescribeInput<Data>) => EventLine) | undefined;
  /** Nothing records it any more; kept so old rows still read. */
  retired?: boolean | undefined;
}

/** Any kind, whatever its data. */
// oxlint-disable-next-line typescript/no-explicit-any
export type AnyEventKind = LoggedEventKind<any>;

export type LoggedEventKinds = Readonly<Record<string, AnyEventKind>>;

export type DataOf<Kind> = Kind extends LoggedEventKind<infer Data> ? Data : never;

/**
 * Type-checks one kind and infers its data from `data`, and a fixed visibility, so recording
 * an `involved` kind without a `subjectEmail` is a type error.
 */
export function defineEventKind<Data, const Fixed extends EventVisibility = EventVisibility>(
  kind: LoggedEventKind<Data, Fixed>,
): LoggedEventKind<Data, Fixed> {
  return kind;
}

/** Whether a kind is always `involved`, so every event of it needs a subject. */
export type AlwaysInvolved<Kind> =
  Kind extends LoggedEventKind<infer _Data, infer Fixed>
    ? [Fixed] extends ["involved"]
      ? true
      : false
    : false;

/**
 * A feature's kinds, each named `<namespace>.<what happened>` in full (`emoji.uploaded`), so a
 * kind can be found by searching for its name.
 */
export function defineEventKinds<
  Kinds extends Readonly<Record<`${string}.${string}`, AnyEventKind>>,
>(kinds: Kinds): Kinds {
  return kinds;
}

/** The version new events of `kind` are written as. */
export function latestVersion(kind: AnyEventKind): number {
  return (kind.previous?.length ?? 0) + 1;
}

/**
 * Stored data of `version`, upgraded through each later version and checked against the
 * latest schema. Null when it can't be read: a version newer than this code (an older Worker
 * still running during a deploy), data that fails its schema, an upgrade that throws, or
 * redacted data.
 */
export function upgradeData<Data>(
  kind: LoggedEventKind<Data>,
  version: number,
  data: unknown,
): Data | null {
  const latest = latestVersion(kind);
  if (
    !Number.isInteger(version) ||
    version < 1 ||
    version > latest ||
    data === null ||
    data === undefined
  ) {
    return null;
  }
  // An upgrade or a refinement that throws makes the event unreadable, not the page.
  try {
    let value: unknown = data;
    for (let v = version; v < latest; v++) {
      const previous = kind.previous?.[v - 1];
      if (!previous) {
        return null;
      }
      const next = previous.step(value);
      if (next === null) {
        return null;
      }
      value = next;
    }
    const parsed = kind.data.safeParse(value);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** The visibility an event of `kind` with `data` is written with. */
export function visibilityOf<Data>(kind: LoggedEventKind<Data>, data: Data): EventVisibility {
  return typeof kind.visibility === "function" ? kind.visibility(data) : kind.visibility;
}

/** Who's reading: their email, and whether they may read everything. */
export interface EventViewer {
  email: string | null;
  admin: boolean;
}

/** The parts of a stored event visibility depends on. */
export interface VisibilityFields {
  visibility: string;
  actorEmail: string | null;
  /** Required, so a caller can't leave it out and quietly hide involved events from their subject. */
  subjectEmail: string | null;
}

function sameEmail(a: string | null, b: string | null): boolean {
  return a !== null && b !== null && a.toLowerCase() === b.toLowerCase();
}

/**
 * Whether `viewer` may read an event: admins read everything; anyone signed in reads public
 * events; the actor also reads their own private ones; the actor and the subject read
 * `involved` ones. Nobody signed in reads nothing. The reader's SQL filter (`visibleTo` in
 * `/server`) is the same rule.
 */
export function canSee(event: VisibilityFields, viewer: EventViewer): boolean {
  if (viewer.email === null) {
    return false;
  }
  if (viewer.admin) {
    return true;
  }
  if (event.visibility === "public") {
    return true;
  }
  if (event.visibility === "involved") {
    return sameEmail(event.actorEmail, viewer.email) || sameEmail(event.subjectEmail, viewer.email);
  }
  return event.visibility === "private" && sameEmail(event.actorEmail, viewer.email);
}
