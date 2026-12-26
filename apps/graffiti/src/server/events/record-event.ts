import { eq } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { events, users } from "../../../db/schema/index";
import { findEventKind } from "../../tools/events";
import type { EventDataOf, EventKind } from "../../tools/events";
import { addToPost, hasIssuePost } from "../../tools/feed/add-to-post.server";
import { SIGNING_CLOSURES } from "../../tools/issues/events";
import { openSigningIssue } from "../../tools/issues/open-signing-issue.server";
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
  teamId: number;
  actor: EventActor;
  thingId: string;
  data: EventDataOf<Kind>;
  /** False when another event says the same on home. A kind that is never posted says so in its tool's `events.ts`. */
  isPosted?: boolean;
};

/**
 * Reports what happened, in the transaction that made it happen, so there is never one without the other. Issues that
 * link what it happened to hear of it here, and a contract that goes out for signing gets one, so the tools themselves
 * know nothing about them.
 */
export const recordEvent = async <Kind extends EventKind>(
  tx: Tx,
  { kind, teamId, actor, thingId, data, isPosted = true }: RecordEventOptions<Kind>,
) => {
  const found = findEventKind(kind);

  if (!found) {
    throw new Error(`No tool reports ${kind}.`);
  }

  // Both first, so that an issue it reaches was linked before the event's time and shows the event.
  const opened =
    kind === "esignature.sent" && actor?.userId
      ? await openSigningIssue(tx, {
          teamId,
          envelopeId: thingId,
          title: data.title,
          senderId: actor.userId,
        })
      : null;

  if (opened) {
    await recordEvent(tx, {
      kind: "issues.opened",
      teamId,
      actor,
      thingId: opened.id,
      data: {
        title: opened.title,
      },
      isPosted: false,
    });
  }

  const closed = await reportProgress(tx, { kind, teamId, thingId, openedId: opened?.id });

  const [event] = await tx
    .insert(events)
    .values({
      teamId,
      kind,
      ...(await readActor(tx, actor)),
      thingType: found.thingType,
      thingId,
      data,
      createdAt: RECORDING_TIME,
    })
    .returning();

  if (isPosted && found.definition.isPosted) {
    await addToPost(tx, event);
  }

  // The contract already tells the sender how signing ended.
  if (isPosted || !Object.values(SIGNING_CLOSURES).some((closure) => closure === kind)) {
    await tellOfEvent(tx, event);
  }

  for (const issue of closed) {
    await recordEvent(tx, {
      kind: issue.kind,
      teamId,
      actor: null,
      thingId: issue.id,
      data: {
        title: issue.title,
        contract: data.title,
      },
      isPosted: await hasIssuePost(tx, teamId, issue.id),
    });
  }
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
