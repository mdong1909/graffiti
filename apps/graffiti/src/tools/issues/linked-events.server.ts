import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { unionAll } from "drizzle-orm/pg-core";

import type { Tx } from "../../../db/client";
import { envelopeItems, events, issueFiles, issueTenders } from "../../../db/schema/index";
import { esignatureEvents } from "../esignature/events";
import { tendersEvents } from "../tenders/events";
import { LINKED_PROGRESS_KINDS } from "./events";

/** What happened to the tenders and contracts on some issues since each was linked, the earliest first. */
export const findLinkedEvents = async (
  tx: Pick<Tx, "select">,
  estateId: number,
  issueIds: ReadonlyArray<string>,
) => {
  const links = unionAll(
    tx
      .select({
        issueId: issueTenders.issueId,
        thingType: sql<string>`${tendersEvents.thingType}::text`.as("linkedType"),
        thingId: sql<string>`${issueTenders.tenderId}`.as("linkedId"),
        linkedAt: sql<Date>`${issueTenders.createdAt}`.as("linkedAt"),
      })
      .from(issueTenders)
      .where(inArray(issueTenders.issueId, [...issueIds])),
    tx
      .select({
        issueId: issueFiles.issueId,
        thingType: sql<string>`${esignatureEvents.thingType}::text`.as("linkedType"),
        thingId: sql<string>`${envelopeItems.envelopeId}`.as("linkedId"),
        linkedAt: sql<Date>`${issueFiles.createdAt}`.as("linkedAt"),
      })
      .from(issueFiles)
      .innerJoin(envelopeItems, eq(envelopeItems.fileId, issueFiles.fileId))
      .where(inArray(issueFiles.issueId, [...issueIds])),
  ).as("links");

  return await tx
    .select({
      issueId: links.issueId,
      event: events,
    })
    .from(links)
    .innerJoin(
      events,
      and(
        eq(events.thingType, links.thingType),
        eq(events.thingId, links.thingId),
        gte(events.createdAt, links.linkedAt),
      ),
    )
    .where(and(eq(events.estateId, estateId), inArray(events.kind, [...LINKED_PROGRESS_KINDS])))
    .orderBy(events.id);
};
