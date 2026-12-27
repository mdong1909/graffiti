import { lineText } from "@graffiti/shared/lines/lineSentence.ts";
import { and, asc, eq, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import { events } from "../../../db/schema/index";
import { findEventKind } from "../../tools/events";

type FindActivityOptions = {
  estateId: number;
  thingType: string;
  thingIds: ReadonlyArray<string>;
  /** Words to leave out of each sentence, because the log is already about the thing. */
  without?: string;
};

/** What has happened to each of a team's things, the latest last, by the thing's id. */
export const findActivity = async ({
  estateId,
  thingType,
  thingIds,
  without = "",
}: FindActivityOptions) => {
  const rows = await db
    .select()
    .from(events)
    .where(
      and(
        eq(events.estateId, estateId),
        eq(events.thingType, thingType),
        inArray(events.thingId, [...thingIds]),
      ),
    )
    .orderBy(asc(events.createdAt), asc(events.id));

  const byThing = new Map<string, Array<Activity>>();

  for (const { id, kind, thingId, data, actorName, actorEmail, createdAt } of rows) {
    const text = findEventKind(kind)?.definition.read(data);

    if (text) {
      const activity = byThing.get(thingId) ?? [];

      const sentence = lineText(text.sentence.replace(without, ""), {
        actor: actorName || actorEmail || "Someone",
        target: "it",
      });

      activity.push({
        id: String(id),
        kind,
        text: text.detail ? `${sentence}: ${text.detail}` : sentence,
        at: createdAt.getTime(),
      });
      byThing.set(thingId, activity);
    }
  }

  return byThing;
};

type Activity = {
  id: string;
  kind: string;
  text: string;
  /** In ms since the epoch. */
  at: number;
};
