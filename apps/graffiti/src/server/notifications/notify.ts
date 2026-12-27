import { eq, sql } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { notifications } from "../../../db/schema/index";
import type { events } from "../../../db/schema/index";
import type { NotificationDataOf, NotificationKind } from "../../tools/notifications";

/** The database's clock, as the columns keep it. */
export const DATABASE_NOW = sql<Date>`(clock_timestamp() at time zone 'UTC')`;

type NotifyOptions<Kind extends NotificationKind> = {
  kind: Kind;
  estateId: number;
  /** Who to tell. The one who did it is left out. */
  userIds: ReadonlyArray<number>;
  /** Null for the app itself. */
  actor: {
    id: number | null;
    name: string | null;
  } | null;
  thingId: string;
  data: NotificationDataOf<Kind>;
  /** The comment or reaction it's about, for `takeBack`. */
  sourceId?: string;
  /** When it shows, if not now. */
  at?: Date;
};

/** Puts something in people's bells, in the transaction that made it happen. */
export const notify = async <Kind extends NotificationKind>(
  tx: Tx,
  { kind, estateId, userIds, actor, thingId, data, sourceId, at }: NotifyOptions<Kind>,
) => {
  const told = [...new Set(userIds)].filter((userId) => userId !== actor?.id);

  if (told.length === 0) {
    return;
  }

  await tx.insert(notifications).values(
    told.map((userId) => ({
      kind,
      estateId,
      userId,
      actorId: actor?.id,
      actorName: actor?.name,
      thingId,
      sourceId,
      data,
      at: at ?? DATABASE_NOW,
    })),
  );
};

/** Removes what everyone was told about a comment or reaction that's gone. */
export const takeBack = async (tx: Tx, sourceId: string) => {
  await tx.delete(notifications).where(eq(notifications.sourceId, sourceId));
};

/** Who did it, as `notify` takes them. */
export const getEventActor = ({
  actorId,
  actorName,
  actorEmail,
}: Pick<typeof events.$inferSelect, "actorId" | "actorName" | "actorEmail">) =>
  actorId === null && actorEmail === null
    ? null
    : {
        id: actorId,
        name: actorName || actorEmail,
      };
