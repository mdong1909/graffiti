import { hashBytes } from "@graffiti/server/crypto/hash-bytes.ts";
import { hashString } from "@graffiti/server/crypto/hash-string.ts";
import { openSealedBytes, sealBytes } from "@graffiti/server/crypto/sealed-bytes.ts";
import { getStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { and, desc, eq, inArray, isNotNull, not, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import { isTenderClosedError } from "../../../db/errors";
import { teams, tenderBids, tenderInvites, tenders } from "../../../db/schema/index";
import { recordEvent } from "../../server/events/record-event";
import { putBidInFiles } from "../files/bid-file.server";
import type { AcraEntry } from "./company";
import { isClosed } from "./is-closed.server";
import { lookUpUen } from "./look-up-uen.server";
import { requireTendersTeam } from "./require-tenders-team.server";
import { sendBidReceipt } from "./send-bid-receipt.server";

/** How long after the deadline a vendor's link still shows them what they sent. */
const LINK_DAYS_AFTER_CLOSING = 14;

/** What a vendor's link opens, or null for a link that is wrong, was replaced or has run out. */
export const findBidPage = async (token: string) => {
  const [found] = await db
    .select({
      inviteId: tenderInvites.id,
      vendorName: tenderInvites.vendorName,
      email: tenderInvites.email,
      declinedAt: tenderInvites.declinedAt,
      tender: {
        id: tenders.id,
        teamId: tenders.teamId,
        createdById: tenders.createdById,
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
        sha256: tenderBids.sha256,
        uen: tenderBids.uen,
        acraName: tenderBids.acraName,
        acraStatus: tenderBids.acraStatus,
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

/**
 * Stores a vendor's bid in place of any earlier one, until the tender closes, and emails them a receipt. The caller
 * checks it is a PDF, and that the UEN looks like one. Says whether the receipt went out: the bid stands either way.
 */
export const submitBid = async (
  token: string,
  { name, bytes, uen }: { name: string; bytes: Uint8Array; uen: string },
) => {
  const page = await findBidPage(token);

  if (!page) {
    throw linkNotFound();
  }

  if (page.isClosed) {
    throw tenderClosed();
  }

  const { inviteId, vendorName, tender } = page;
  const storage = getStorageProvider();
  const fileName = name.slice(0, 255);
  const sha256 = hashBytes(bytes);

  // Asked while the file is on its way, and only waited for once the bid is in.
  const lookup = lookUpUen(uen);

  // The name and type give away nothing about the vendor or what is in it.
  const { key } = await storage.uploadFile({
    name: "bid",
    type: "application/octet-stream",
    body: await sealBytes(bytes, inviteId),
  });

  let stored: { submittedAt: Date; replacedKey: string | undefined };

  try {
    stored = await db.transaction(async (tx) => {
      // One upload at a time, and only if the link wasn't replaced while this one was on its way.
      const { vendorId } = await lockInvite(tx, inviteId, token);

      const [earlier] = await tx
        .select({
          storageKey: tenderBids.storageKey,
        })
        .from(tenderBids)
        .where(eq(tenderBids.inviteId, inviteId));

      const values = {
        storageKey: key,
        fileName,
        size: bytes.byteLength,
        sha256,
        uen,
        // An earlier bid's answer may be about another company.
        acraName: null,
        acraStatus: null,
        submittedAt: sql`clock_timestamp()`,
      };

      const [{ id, submittedAt }] = await tx
        .insert(tenderBids)
        .values({
          inviteId,
          ...values,
        })
        .onConflictDoUpdate({
          target: tenderBids.inviteId,
          set: values,
        })
        .returning({
          id: tenderBids.id,
          submittedAt: tenderBids.submittedAt,
        });

      await putBidInFiles(tx, {
        id,
        storageKey: key,
        vendorName,
        vendorId,
        tender,
      });

      await tx
        .update(tenderInvites)
        .set({
          declinedAt: null,
        })
        .where(eq(tenderInvites.id, inviteId));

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

      return { submittedAt, replacedKey: earlier?.storageKey };
    });
  } catch (error) {
    await deleteUnused(key);

    throw isTenderClosedError(error) ? tenderClosed() : error;
  }

  if (stored.replacedKey) {
    await deleteUnused(stored.replacedKey);
  }

  const entry = await saveAcraEntry(key, await lookup);

  return {
    isReceiptSent: await sendBidReceipt({
      ...page,
      fileName,
      sha256,
      company: {
        uen,
        acraName: entry?.acraName ?? null,
        acraStatus: entry?.acraStatus ?? null,
      },
      submittedAt: stored.submittedAt,
      isReplacement: stored.replacedKey !== undefined,
    }),
  };
};

/**
 * Adds what ACRA's register said to the bid with this file, and gives back what was saved. Null when the tender closed
 * first, because the database takes no change to a bid after that: it stays as not checked.
 */
const saveAcraEntry = async (storageKey: string, entry: AcraEntry | null) => {
  if (!entry) {
    return null;
  }

  const stillOpen = db
    .select({
      id: tenderInvites.id,
    })
    .from(tenderInvites)
    .innerJoin(tenders, eq(tenders.id, tenderInvites.tenderId))
    .where(not(isClosed));

  try {
    const [saved] = await db
      .update(tenderBids)
      .set({
        acraName: entry.acraName,
        acraStatus: entry.acraStatus,
      })
      .where(and(eq(tenderBids.storageKey, storageKey), inArray(tenderBids.inviteId, stillOpen)))
      .returning({
        id: tenderBids.id,
      });

    return saved ? entry : null;
  } catch (error) {
    // The bid is in, so the vendor isn't told that it failed.
    logger.warn({ error }, "Couldn't save what ACRA's register said about a bid");

    return null;
  }
};

/** The UEN this vendor gave with their last bid to the same estate, so they needn't type it again. */
export const findLastUen = async (teamId: number, email: string) => {
  const [last] = await db
    .select({
      uen: tenderBids.uen,
    })
    .from(tenderBids)
    .innerJoin(tenderInvites, eq(tenderInvites.id, tenderBids.inviteId))
    .innerJoin(tenders, eq(tenders.id, tenderInvites.tenderId))
    .where(
      and(eq(tenders.teamId, teamId), eq(tenderInvites.email, email), isNotNull(tenderBids.uen)),
    )
    .orderBy(desc(tenderBids.submittedAt))
    .limit(1);

  return last?.uen ?? null;
};

/** Records that a vendor won't bid. They can still send a bid until the tender closes, which takes it back. */
export const declineToBid = async (token: string) => {
  const page = await findBidPage(token);

  if (!page) {
    throw linkNotFound();
  }

  const { inviteId, vendorName, tender } = page;

  await db.transaction(async (tx) => {
    // A bid being sent holds the same lock, so there is never both a bid and a refusal.
    const { declinedAt } = await lockInvite(tx, inviteId, token);

    const [now] = await tx
      .select({
        isClosed,
        bidId: tenderBids.id,
      })
      .from(tenderInvites)
      .innerJoin(tenders, eq(tenders.id, tenderInvites.tenderId))
      .leftJoin(tenderBids, eq(tenderBids.inviteId, tenderInvites.id))
      .where(eq(tenderInvites.id, inviteId));

    if (now.isClosed) {
      throw refused("This tender has closed.");
    }

    if (now.bidId) {
      throw refused("You’ve already sent a bid. You can replace it, but not take it back.");
    }

    if (declinedAt) {
      return;
    }

    await tx
      .update(tenderInvites)
      .set({
        declinedAt: new Date(),
      })
      .where(eq(tenderInvites.id, inviteId));

    await recordEvent(tx, {
      kind: "tenders.declined",
      teamId: tender.teamId,
      actor: null,
      thingId: tender.id,
      data: {
        title: tender.title,
        vendor: vendorName,
      },
    });
  });
};

/** Holds a vendor's invite until the transaction ends, and refuses a link that was replaced since it was looked up. */
const lockInvite = async (tx: Tx, inviteId: string, token: string) => {
  const [invite] = await tx
    .select({
      declinedAt: tenderInvites.declinedAt,
      vendorId: tenderInvites.vendorId,
    })
    .from(tenderInvites)
    .where(and(eq(tenderInvites.id, inviteId), eq(tenderInvites.tokenHash, hashString(token))))
    .for("update");

  if (!invite) {
    throw linkNotFound();
  }

  return invite;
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

const tenderClosed = () => refused("This tender has closed, so your bid can’t be changed.");

const refused = (message: string) =>
  new AppError(AppErrorCode.FORBIDDEN, {
    message,
  });
