import { and, eq } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { events, notifications, users } from "../../../db/schema/index";
import { findEventKind } from "../../tools/events";
import type { EventDataOf, EventKind } from "../../tools/events";
import { addToPost } from "../../tools/feed/add-to-post.server";
import { findOrOpenIssue, isFollowed } from "../../tools/issues/find-or-open-issue.server";
import { reportProgress } from "../../tools/issues/report-progress.server";
import { tellOfEvent } from "../notifications/tell-of-event";
import { RECORDING_TIME } from "./recording-time";

/** Someone with an account, someone signing without one, or null for the app itself. */
type EventActor =
  | {
      userId: number;
    }
  | {
      userId: number | null;
      name: string;
      email: string;
    }
  | null;

type RecordEventOptions<Kind extends EventKind> = {
  kind: Kind;
  estateId: number;
  actor: EventActor;
  thingId: string;
  data: EventDataOf<Kind>;
  /** False when another event says the same on home. A kind that is never posted says so in its tool's `events.ts`. */
  isPosted?: boolean;
  /** Who has just heard the same another way, so the bell leaves them out. */
  knowing?: ReadonlyArray<number>;
};

/**
 * Reports what happened, in the transaction that made it happen, so there is never one without the other. Contracts and
 * tenders are followed as issues, which hear of it here, so the tools themselves know nothing about them.
 */
export const recordEvent = async <Kind extends EventKind>(
  tx: Tx,
  { kind, estateId, actor, thingId, data, isPosted = true, knowing }: RecordEventOptions<Kind>,
) => {
  const found = findEventKind(kind);

  if (!found) {
    throw new Error(`No tool reports ${kind}.`);
  }

  const { thingType, definition } = found;
  const showsOnHome = isPosted && definition.isPosted;

  // Both first, so that an issue it reaches was linked before the event's time and shows the event.
  const issue =
    showsOnHome && isFollowed(thingType)
      ? await openIssueFor(tx, {
          estateId,
          thingType,
          thingId,
          senderId: kind === "esignature.sent" ? (actor?.userId ?? undefined) : undefined,
        })
      : null;
  const closed = await reportProgress(tx, {
    kind,
    estateId,
    thingId,
    openedId: issue?.isNew && OPENING_KINDS.has(kind) ? issue.id : undefined,
  });

  const [event] = await tx
    .insert(events)
    .values({
      estateId,
      kind,
      ...(await readActor(tx, actor)),
      thingType,
      thingId,
      data,
      createdAt: RECORDING_TIME,
    })
    .returning();

  if (showsOnHome) {
    await addToPost(tx, event, issue?.id);
  }

  await tellOfEvent(tx, event, knowing);

  for (const { id, kind: closure, title } of closed) {
    await recordEvent(tx, {
      kind: closure,
      estateId,
      actor: null,
      thingId: id,
      data: {
        title,
        contract: data.title,
      },
      // The post of the contract's own issue says how signing ended already.
      isPosted: id !== issue?.id,
      knowing: await findWhoKnows(tx, event),
    });
  }
};

/** What a contract's or tender's issue is opened for, so there's nothing to catch up on. */
const OPENING_KINDS: ReadonlySet<string> = new Set(["esignature.sent", "tenders.opened"]);

/** The issue a contract or tender is followed as, opened and reported when it has none. */
export const openIssueFor = async (tx: Tx, thing: Parameters<typeof findOrOpenIssue>[1]) => {
  const { id, opened } = await findOrOpenIssue(tx, thing);

  if (opened) {
    await recordEvent(tx, {
      kind: "issues.opened",
      estateId: thing.estateId,
      actor: {
        userId: opened.openedById,
      },
      thingId: id,
      data: {
        title: opened.title,
      },
      // What happened to the contract or tender is the news.
      isPosted: false,
    });
  }

  return { id, isNew: opened !== null };
};

/** Whoever did it, and whoever the bell just told of it. */
const findWhoKnows = async (
  tx: Tx,
  { kind, thingId, actorId }: Pick<typeof events.$inferSelect, "kind" | "thingId" | "actorId">,
) => {
  const told = await tx
    .select({
      userId: notifications.userId,
    })
    .from(notifications)
    .where(and(eq(notifications.thingId, thingId), eq(notifications.kind, kind)));

  return [...told.map(({ userId }) => userId), ...(actorId === null ? [] : [actorId])];
};

const readActor = async (tx: Tx, actor: EventActor) => {
  if (!actor) {
    return {};
  }

  if ("email" in actor) {
    return {
      actorId: actor.userId,
      actorName: actor.name,
      actorEmail: actor.email,
    };
  }

  const [user] = await tx
    .select({
      actorId: users.id,
      actorName: users.name,
      actorEmail: users.email,
    })
    .from(users)
    .where(eq(users.id, actor.userId));

  return user;
};
