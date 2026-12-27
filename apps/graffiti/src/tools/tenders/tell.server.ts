import { eq } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { tenders } from "../../../db/schema/index";
import type { events } from "../../../db/schema/index";
import { getEventActor, notify } from "../../server/notifications/notify";
import { tendersEvents } from "./events";

/** Tells whoever opened a tender about its bids, and when it opens, about its closing ahead of time. */
export const tellOfTender = async (tx: Tx, event: typeof events.$inferSelect) => {
  const { kind, estateId, thingId } = event;

  if (kind !== "tenders.opened" && kind !== "tenders.bid" && kind !== "tenders.declined") {
    return;
  }

  const [{ createdById, title, closesAt }] = await tx
    .select({
      createdById: tenders.createdById,
      title: tenders.title,
      closesAt: tenders.closesAt,
    })
    .from(tenders)
    .where(eq(tenders.id, thingId));
  const notice = {
    estateId,
    thingId,
    userIds: [createdById],
  };

  if (kind === "tenders.opened") {
    await notify(tx, {
      ...notice,
      kind: "tenders.closed",
      // Closing is nobody's doing, so it's news to whoever opened it too.
      actor: null,
      data: {
        title,
      },
      // The deadline can't move once it's set.
      at: closesAt,
    });

    return;
  }

  await notify(tx, {
    ...notice,
    kind,
    actor: getEventActor(event),
    data: tendersEvents.kinds[kind].data.parse(event.data),
  });
};
