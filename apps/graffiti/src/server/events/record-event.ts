import { eq } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { events, users } from "../../../db/schema/index";
import { findEventKind } from "../../tools/events";
import type { EventDataOf, EventKind } from "../../tools/events";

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
};

/** Reports what happened, in the transaction that made it happen, so there is never one without the other. */
export const recordEvent = async <Kind extends EventKind>(
  tx: Tx,
  { kind, teamId, actor, thingId, data }: RecordEventOptions<Kind>,
) => {
  const found = findEventKind(kind);

  if (!found) {
    throw new Error(`No tool reports ${kind}.`);
  }

  await tx.insert(events).values({
    teamId,
    kind,
    ...(await readActor(tx, actor)),
    thingType: found.thingType,
    thingId,
    data,
  });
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
