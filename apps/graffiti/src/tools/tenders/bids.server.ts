import { hashString } from "@graffiti/server/crypto/hash-string.ts";
import { openSealedBytes, sealBytes } from "@graffiti/server/crypto/sealed-bytes.ts";
import { getStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { and, eq, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import { isTenderClosedError } from "../../../db/errors";
import { teams, tenderBids, tenderInvites, tenders } from "../../../db/schema/index";
import { recordEvent } from "../../server/events/record-event";
import { isClosed } from "./is-closed.server";
import { requireTendersTeam } from "./require-tenders-team.server";

/** How long after the deadline a vendor's link still shows them what they sent. */
const LINK_DAYS_AFTER_CLOSING = 30;

/** What a vendor's link opens, or null for a link that is wrong, was replaced or has run out. */
export const findBidPage = async (token: string) => {
  const [found] = await db
    .select({
      inviteId: tenderInvites.id,
      vendorName: tenderInvites.vendorName,
      tender: {
        id: tenders.id,
        teamId: tenders.teamId,
        title: tenders.title,
        description: tenders.description,
        closesAt: tenders.closesAt,
      },
      teamName: teams.name,
      isClosed,
      bid: {
        id: tenderBids.id,
        fileName: tenderBids.fileName,
        size: tenderBids.size,
        submittedAt: tenderBids.submittedAt,
        storageKey: tenderBids.storageKey,
      },
    })
    .from(tenderInvites)
    .innerJoin(tenders, eq(tenders.id, tenderInvites.tenderId))
    .innerJoin(teams, eq(teams.id, tenders.teamId))
    .leftJoin(tenderBids, eq(tenderBids.inviteId, tenderInvites.id))
    .where(
      and(
        eq(tenderInvites.tokenHash, hashString(token)),
        sql`${tenders.closesAt} + make_interval(days => ${LINK_DAYS_AFTER_CLOSING}) > clock_timestamp()`,
      ),
    );

  return found ?? null;
};

/** Stores a vendor's bid in place of any earlier one, until the tender closes. The caller checks it is a PDF. */
export const submitBid = async (
  token: string,
  { name, bytes }: { name: string; bytes: Uint8Array },
) => {
  const page = await findBidPage(token);

  if (!page) {
    throw linkNotFound();
  }

  if (page.isClosed) {
    throw tenderClosed();
  }

  const { inviteId, tender } = page;
  const storage = getStorageProvider();

  // The name and type give away nothing about the vendor or what is in it.
  const { key } = await storage.uploadFile({
    name: "bid",
    type: "application/octet-stream",
    body: await sealBytes(bytes, inviteId),
  });

  let replacedKey: string | undefined;

  try {
    replacedKey = await db.transaction(async (tx) => {
      // One upload at a time, and only if the link wasn't replaced while this one was on its way.
      const [invite] = await tx
        .select({
          id: tenderInvites.id,
        })
        .from(tenderInvites)
        .where(and(eq(tenderInvites.id, inviteId), eq(tenderInvites.tokenHash, hashString(token))))
        .for("update");

      if (!invite) {
        throw linkNotFound();
      }

      const [earlier] = await tx
        .select({
          storageKey: tenderBids.storageKey,
        })
        .from(tenderBids)
        .where(eq(tenderBids.inviteId, inviteId));

      const values = {
        storageKey: key,
        fileName: name.slice(0, 255),
        size: bytes.byteLength,
        submittedAt: sql`clock_timestamp()`,
      };

      await tx
        .insert(tenderBids)
        .values({
          inviteId,
          ...values,
        })
        .onConflictDoUpdate({
          target: tenderBids.inviteId,
          set: values,
        });

      if (!earlier) {
        await recordEvent(tx, {
          kind: "tenders.bid",
          teamId: tender.teamId,
          actor: null,
          thingId: tender.id,
          data: {
            title: tender.title,
          },
        });
      }

      return earlier?.storageKey;
    });
  } catch (error) {
    await deleteUnused(key);

    throw isTenderClosedError(error) ? tenderClosed() : error;
  }

  if (replacedKey) {
    await deleteUnused(replacedKey);
  }
};

/** A vendor's own bid, before and after the deadline, or null when they have none. */
export const readOwnBid = async (token: string) => {
  const page = await findBidPage(token);

  return page?.bid ? await readStored(page.inviteId, page.bid) : null;
};

/** A bid for someone who may see the estate's tenders. Null until its tender has closed, as for one that isn't theirs. */
export const readBid = async (userId: number, bidId: string) => {
  const teamId = await requireTendersTeam(userId, "tenders.view");

  const [bid] = await db
    .select({
      inviteId: tenderBids.inviteId,
      storageKey: tenderBids.storageKey,
      fileName: tenderBids.fileName,
    })
    .from(tenderBids)
    .innerJoin(tenderInvites, eq(tenderInvites.id, tenderBids.inviteId))
    .innerJoin(tenders, eq(tenders.id, tenderInvites.tenderId))
    .where(and(eq(tenderBids.id, bidId), eq(tenders.teamId, teamId), isClosed));

  return bid ? await readStored(bid.inviteId, bid) : null;
};

const readStored = async (
  inviteId: string,
  { storageKey, fileName }: { storageKey: string; fileName: string },
) => {
  const sealed = await getStorageProvider().getFile(storageKey);

  if (!sealed) {
    throw new Error(`${storageKey} is not in storage.`);
  }

  return { fileName, bytes: await openSealedBytes(sealed, inviteId) };
};

// What was asked for is already done or refused by now, so a failure here only leaves an encrypted object behind.
// A commit can succeed and still look failed when the connection drops, so a file a bid points to stays.
const deleteUnused = async (key: string) => {
  try {
    if ((await db.$count(tenderBids, eq(tenderBids.storageKey, key))) > 0) {
      return;
    }

    await getStorageProvider().deleteFile(key);
  } catch (error) {
    logger.error({ key, error }, "Couldn't delete a bid's unused file");
  }
};

const linkNotFound = () =>
  new AppError(AppErrorCode.NOT_FOUND, {
    message: "This link no longer works. Use the one in your latest email.",
  });

const tenderClosed = () =>
  new AppError(AppErrorCode.FORBIDDEN, {
    message: "This tender has closed, so your bid can’t be changed.",
  });
