import { and, desc, eq, isNotNull, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import { tenderBids, tenderInvites, tenders } from "../../../db/schema/index";
import { isClosed } from "./is-closed.server";

/**
 * Each tender a vendor was invited to, once, however many of its addresses were: it bid if any of them did, and declined
 * only if all did. Of a sealed bid, it says only that it's there.
 */
export const findVendorTenders = async (estateId: number) =>
  await db
    .select({
      vendorId: tenderInvites.vendorId,
      id: tenders.id,
      title: tenders.title,
      isClosed,
      isInviteSent: sql<boolean>`bool_or(${isNotNull(tenderInvites.sentAt)})`,
      hasDeclined: sql<boolean>`bool_and(${isNotNull(tenderInvites.declinedAt)})`,
      hasBid: sql<boolean>`bool_or(${isNotNull(tenderBids.id)})`,
      createdAt: sql`min(${tenderInvites.createdAt})`.mapWith(tenderInvites.createdAt),
    })
    .from(tenderInvites)
    .innerJoin(tenders, eq(tenders.id, tenderInvites.tenderId))
    .leftJoin(tenderBids, eq(tenderBids.inviteId, tenderInvites.id))
    .where(and(eq(tenders.estateId, estateId), isNotNull(tenderInvites.vendorId)))
    .groupBy(tenderInvites.vendorId, tenders.id);

/** The UEN each vendor gave with its bid for the last tender to close. One whose tender is still open stays sealed. */
export const findBidUens = async (estateId: number) => {
  const rows = await db
    .selectDistinctOn([tenderInvites.vendorId], {
      vendorId: tenderInvites.vendorId,
      uen: tenderBids.uen,
      acraName: tenderBids.acraName,
    })
    .from(tenderBids)
    .innerJoin(tenderInvites, eq(tenderInvites.id, tenderBids.inviteId))
    .innerJoin(tenders, eq(tenders.id, tenderInvites.tenderId))
    .where(
      and(
        eq(tenders.estateId, estateId),
        isClosed,
        isNotNull(tenderInvites.vendorId),
        isNotNull(tenderBids.uen),
      ),
    )
    .orderBy(tenderInvites.vendorId, desc(tenders.closesAt), desc(tenders.id));

  return new Map(
    rows.flatMap(({ vendorId, uen, acraName }) =>
      vendorId !== null && uen !== null ? [[vendorId, { uen, acraName }] as const] : [],
    ),
  );
};
