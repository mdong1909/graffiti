import { asc, count, desc, eq, and, inArray, isNotNull, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import { tenderBids, tenderInvites, tenders, users } from "../../../db/schema/index";
import { findActivity } from "../../server/events/find-activity";
import type { Thing } from "../define-thing";
import { FOR_TENDER, tendersEvents } from "./events";
import { isClosed } from "./is-closed.server";
import { formatTenderPath } from "./paths";
import { getTenderBadge } from "./tender-status";

/** The team's tenders, or those of `ids` that are theirs, the last to close first. */
export const findTenders = async (estateId: number, ids?: ReadonlyArray<string>) => {
  const rows = await db
    .select({
      id: tenders.id,
      title: tenders.title,
      description: tenders.description,
      closesAt: tenders.closesAt,
      isClosed,
      createdBy: users.name,
    })
    .from(tenders)
    .innerJoin(users, eq(users.id, tenders.createdById))
    .where(and(eq(tenders.estateId, estateId), ids && inArray(tenders.id, [...ids])))
    .orderBy(desc(tenders.closesAt), desc(tenders.id));

  const tenderIds = rows.map(({ id }) => id);
  const [invites, bids, activity] = await Promise.all([
    findInvites(tenderIds),
    findOpenedBids(tenderIds),
    findActivity({
      estateId,
      thingType: tendersEvents.thingType,
      thingIds: tenderIds,
      without: FOR_TENDER,
    }),
  ]);

  return rows.map((tender) => ({
    ...tender,
    closesAt: tender.closesAt.toISOString(),
    bidCount: invites.filter(({ tenderId, hasBid }) => tenderId === tender.id && hasBid).length,
    vendors: invites
      .filter(({ tenderId }) => tenderId === tender.id)
      .map(({ id, vendorId, name, email, sentAt, declinedAt, hasBid }) => ({
        id,
        vendorId,
        name,
        email,
        isInviteSent: sentAt !== null,
        hasDeclined: declinedAt !== null,
        hasBid,
        bid: bids.get(id) ?? null,
      })),
    activity: activity.get(tender.id) ?? [],
  }));
};

export type TenderRecord = Awaited<ReturnType<typeof findTenders>>[number];

/** How the team's tenders among `ids` stand. Of a sealed one's bids, it says only how many there are. */
export const findTenderSummaries = async (estateId: number, ids: ReadonlyArray<string>) =>
  await db
    .select({
      id: tenders.id,
      title: tenders.title,
      closesAt: tenders.closesAt,
      isClosed,
      bidCount: count(tenderBids.id),
    })
    .from(tenders)
    .leftJoin(tenderInvites, eq(tenderInvites.tenderId, tenders.id))
    .leftJoin(tenderBids, eq(tenderBids.inviteId, tenderInvites.id))
    .where(and(eq(tenders.estateId, estateId), inArray(tenders.id, [...ids])))
    .groupBy(tenders.id);

/** Where each tender opens and how it stands, by id. */
export const findTenderThings = async (estateId: number, ids: ReadonlyArray<string>) => {
  if (ids.length === 0) {
    return new Map<string, Thing>();
  }

  const summaries = await findTenderSummaries(estateId, ids);

  return new Map(
    summaries.map((tender): [string, Thing] => [
      tender.id,
      {
        href: formatTenderPath(tender.id),
        state: getTenderBadge(tender),
      },
    ]),
  );
};

const findInvites = async (tenderIds: ReadonlyArray<string>) =>
  await db
    .select({
      id: tenderInvites.id,
      tenderId: tenderInvites.tenderId,
      vendorId: tenderInvites.vendorId,
      name: tenderInvites.vendorName,
      email: tenderInvites.email,
      sentAt: tenderInvites.sentAt,
      declinedAt: tenderInvites.declinedAt,
      hasBid: sql<boolean>`${isNotNull(tenderBids.id)}`,
    })
    .from(tenderInvites)
    .leftJoin(tenderBids, eq(tenderBids.inviteId, tenderInvites.id))
    .where(inArray(tenderInvites.tenderId, [...tenderIds]))
    .orderBy(asc(tenderInvites.vendorName), asc(tenderInvites.id));

/** The bids of the tenders that have closed, by invite. Of a sealed one, the estate learns only that it is there. */
const findOpenedBids = async (tenderIds: ReadonlyArray<string>) => {
  const rows = await db
    .select({
      inviteId: tenderBids.inviteId,
      id: tenderBids.id,
      fileName: tenderBids.fileName,
      size: tenderBids.size,
      sha256: tenderBids.sha256,
      uen: tenderBids.uen,
      acraName: tenderBids.acraName,
      acraStatus: tenderBids.acraStatus,
      submittedAt: tenderBids.submittedAt,
    })
    .from(tenderBids)
    .innerJoin(tenderInvites, eq(tenderInvites.id, tenderBids.inviteId))
    .innerJoin(tenders, eq(tenders.id, tenderInvites.tenderId))
    .where(and(inArray(tenders.id, [...tenderIds]), isClosed));

  return new Map(
    rows.map(({ inviteId, submittedAt, ...bid }) => [
      inviteId,
      {
        ...bid,
        submittedAt: submittedAt.toISOString(),
      },
    ]),
  );
};
