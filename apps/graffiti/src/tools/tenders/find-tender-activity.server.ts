import { lineText } from "@graffiti/shared/lines/lineSentence.ts";
import { and, asc, eq, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import { events } from "../../../db/schema/index";
import { findEventKind } from "../events";
import { FOR_TENDER, tendersEvents } from "./events";

/** What has happened to each of the team's tenders, the latest last, by the tender's id. */
export const findTenderActivity = async (teamId: number, tenderIds: ReadonlyArray<string>) => {
  const rows = await db
    .select()
    .from(events)
    .where(
      and(
        eq(events.teamId, teamId),
        eq(events.thingType, tendersEvents.thingType),
        inArray(events.thingId, [...tenderIds]),
      ),
    )
    .orderBy(asc(events.createdAt), asc(events.id));

  const byTender = new Map<string, Array<TenderActivity>>();

  for (const { id, kind, thingId, data, actorName, actorEmail, createdAt } of rows) {
    const text = findEventKind(kind)?.definition.read(data);

    if (text) {
      const activity = byTender.get(thingId) ?? [];

      activity.push({
        id: String(id),
        kind,
        text: lineText(text.sentence.replace(FOR_TENDER, ""), {
          actor: actorName || actorEmail || "Someone",
        }),
        at: createdAt.getTime(),
      });
      byTender.set(thingId, activity);
    }
  }

  return byTender;
};

type TenderActivity = {
  id: string;
  kind: string;
  text: string;
  /** In ms since the epoch. */
  at: number;
};
