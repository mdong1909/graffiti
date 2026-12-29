import { AppError } from "@graffiti/shared/errors/app-error.ts";
import {
  RecipientRole,
  SigningStatus,
  EstateMemberInviteStatus,
} from "@graffiti/shared/records/enums.ts";
import type { Recipient } from "@graffiti/shared/records/rows.ts";
import { and, asc, eq, isNull, sql } from "drizzle-orm";

import type { Db, Tx } from "../../../../db/client";
import { estateMemberInvites, estateMembers, users } from "../../../../db/schema/index";
import { isInviteForEmail } from "../../../server/team/pending-invite";

type SignerRecipient = Pick<Recipient, "userId" | "email" | "role" | "signingStatus">;

/**
 * Who has to be behind a recipient's link:
 *
 * - `LINK`: a vendor, its contractors included, for whom holding the link is enough.
 * - `ACCOUNT`: someone who is or was a member, and only while their membership and account are active.
 * - `INVITED`: someone invited who has not joined. They sign once they have an account.
 */
export type Signer =
  | {
      type: "LINK";
    }
  | {
      type: "ACCOUNT";
      userId: number;
      isActive: boolean;
    }
  | {
      type: "INVITED";
    };

type FindSignerOptions = {
  recipient: SignerRecipient;
  estateId: number;
};

/**
 * Decides who has to be behind a recipient's link, from the recipient's stored account and otherwise their email. It
 * is read again on every request, so an invite, a joining or an ended membership counts from that moment. Someone
 * whose membership has ended is never treated as a vendor.
 */
export const findSigner = async (
  client: Db | Tx,
  { recipient, estateId }: FindSignerOptions,
): Promise<Signer> => {
  // A CC only gets a copy. Someone who signed by link before they joined can still open what they signed.
  if (
    recipient.role === RecipientRole.CC ||
    (recipient.signingStatus === SigningStatus.SIGNED && recipient.userId === null)
  ) {
    return { type: "LINK" };
  }

  const userId =
    recipient.userId ?? (await findMemberIdByEmail(client, { email: recipient.email, estateId }));

  if (userId !== null) {
    return {
      type: "ACCOUNT",
      userId,
      isActive: await isActiveSigner(client, { userId, estateId }),
    };
  }

  const [invite] = await client
    .select({
      id: estateMemberInvites.id,
    })
    .from(estateMemberInvites)
    .where(
      and(
        eq(estateMemberInvites.estateId, estateId),
        // An expired invite counts too: it can be sent again, and until then the link alone must not be enough.
        eq(estateMemberInvites.status, EstateMemberInviteStatus.PENDING),
        isInviteForEmail(recipient.email.trim()),
        isNull(estateMemberInvites.vendorId),
      ),
    )
    .limit(1);

  return { type: invite ? "INVITED" : "LINK" };
};

export type SignerAccess = "ALLOWED" | "SIGN_IN" | "WRONG_ACCOUNT";

/**
 * Whether the person at this browser may act as the signer. `viewerId` is their account, if they are signed in.
 */
export const getSignerAccess = (signer: Signer, viewerId: number | undefined): SignerAccess => {
  if (signer.type === "LINK") {
    return "ALLOWED";
  }

  if (viewerId === undefined) {
    return "SIGN_IN";
  }

  return signer.type === "ACCOUNT" && signer.isActive && signer.userId === viewerId
    ? "ALLOWED"
    : "WRONG_ACCOUNT";
};

export const assertSignerAccess = (access: SignerAccess) => {
  if (access === "SIGN_IN") {
    throw new AppError("SIGNER_SIGN_IN_REQUIRED", {
      message: "Sign in to open this document",
      statusCode: 401,
    });
  }

  if (access === "WRONG_ACCOUNT") {
    throw new AppError("SIGNER_WRONG_ACCOUNT", {
      message: "This document was sent to someone else",
      statusCode: 403,
    });
  }
};

/**
 * The signed-in person who sent a signing request, if anyone is signed in.
 */
export type SigningViewer = {
  userId: number;
  sessionId: number;
};

/**
 * Reads the signer again inside the transaction that signs or rejects, and holds their account so it cannot be
 * switched off before that is stored. Take the envelope's lock first: ending a membership takes them in that order.
 */
export const lockSigner = async (
  tx: Tx,
  { recipient, estateId, viewerId }: FindSignerOptions & { viewerId: number | undefined },
) => {
  if (viewerId !== undefined) {
    await tx
      .select({
        id: users.id,
      })
      .from(users)
      .where(eq(users.id, viewerId))
      .for("share");
  }

  const signer = await findSigner(tx, { recipient, estateId });

  assertSignerAccess(getSignerAccess(signer, viewerId));

  return signer;
};

const findMemberIdByEmail = async (
  client: Db | Tx,
  { email, estateId }: { email: string; estateId: number },
) => {
  const [member] = await client
    .select({
      userId: users.id,
    })
    .from(users)
    .innerJoin(estateMembers, eq(estateMembers.userId, users.id))
    .where(
      and(
        eq(estateMembers.estateId, estateId),
        eq(sql`lower(${users.email})`, email.trim().toLowerCase()),
        isNull(estateMembers.vendorId),
      ),
    )
    .orderBy(asc(users.id))
    .limit(1);

  return member?.userId ?? null;
};

const isActiveSigner = async (
  client: Db | Tx,
  { userId, estateId }: { userId: number; estateId: number },
) => {
  const [member] = await client
    .select({
      endedAt: estateMembers.endedAt,
      banned: users.banned,
    })
    .from(estateMembers)
    .innerJoin(users, eq(users.id, estateMembers.userId))
    .where(and(eq(estateMembers.userId, userId), eq(estateMembers.estateId, estateId)));

  return member !== undefined && member.endedAt === null && !member.banned;
};
