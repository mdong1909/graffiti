import { asc, count, desc, eq, and, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import { tenderBids, tenderInvites, tenders, users } from "../../../db/schema/index";
import { isClosed } from "./is-closed.server";
import { formatTenderPath } from "./paths";

/** The team's tenders, or those of `ids` that are theirs, the last to close first. */
export const findTenders = async (teamId: number, ids?: ReadonlyArray<string>) => {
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
    .where(and(eq(tenders.teamId, teamId), ids && inArray(tenders.id, [...ids])))
    .orderBy(desc(tenders.closesAt), desc(tenders.id));

  const tenderIds = rows.map(({ id }) => id);
  const [invites, bids, bidCounts] = await Promise.all([
    findInvites(tenderIds),
    findOpenedBids(tenderIds),
    countBids(tenderIds),
  ]);

  return rows.map((tender) => ({
    ...tender,
    closesAt: tender.closesAt.toISOString(),
    bidCount: bidCounts.get(tender.id) ?? 0,
    vendors: invites
      .filter(({ tenderId }) => tenderId === tender.id)
      .map(({ id, name, email, sentAt }) => ({
        id,
        name,
        email,
        isInviteSent: sentAt !== null,
        bid: bids.get(id) ?? null,
      })),
  }));
};

export type TenderRecord = Awaited<ReturnType<typeof findTenders>>[number];

/** Where each tender opens, by id. */
export const findTenderLinks = async (teamId: number, ids: ReadonlyArray<string>) => {
  const rows = await db
    .select({
      id: tenders.id,
    })
    .from(tenders)
    .where(and(eq(tenders.teamId, teamId), inArray(tenders.id, [...ids])));

  return new Map(rows.map(({ id }) => [id, formatTenderPath(id)]));
};

const findInvites = async (tenderIds: ReadonlyArray<string>) =>
  await db
    .select({
      id: tenderInvites.id,
      tenderId: tenderInvites.tenderId,
      name: tenderInvites.vendorName,
      email: tenderInvites.email,
      sentAt: tenderInvites.sentAt,
    })
    .from(tenderInvites)
    .where(inArray(tenderInvites.tenderId, [...tenderIds]))
    .orderBy(asc(tenderInvites.vendorName), asc(tenderInvites.id));

/** The bids of the tenders that have closed, by invite. A sealed one is never read, not even who it is from. */
const findOpenedBids = async (tenderIds: ReadonlyArray<string>) => {
  const rows = await db
    .select({
      inviteId: tenderBids.inviteId,
      id: tenderBids.id,
      fileName: tenderBids.fileName,
      size: tenderBids.size,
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

const countBids = async (tenderIds: ReadonlyArray<string>) => {
  const rows = await db
    .select({
      tenderId: tenderInvites.tenderId,
      bids: count(),
    })
    .from(tenderBids)
    .innerJoin(tenderInvites, eq(tenderInvites.id, tenderBids.inviteId))
    .where(inArray(tenderInvites.tenderId, [...tenderIds]))
    .groupBy(tenderInvites.tenderId);

  return new Map(rows.map(({ tenderId, bids }) => [tenderId, bids]));
};
