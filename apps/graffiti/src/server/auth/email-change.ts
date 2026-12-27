import { randomInt } from "node:crypto";

import { sendMail } from "@graffiti/email/mailer";
import { EmailChangeTemplate } from "@graffiti/email/templates/email-change";
import { hashString } from "@graffiti/server/crypto/hash-string.ts";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { UserSecurityAuditLogType } from "@graffiti/shared/records/enums.ts";
import {
  EMAIL_CHANGE_MINUTES,
  ZEmailChangeSchema,
  ZEmailChangeToken,
} from "@graffiti/shared/types/auth/email-change.ts";
import type { EmailChangeProof } from "@graffiti/shared/types/auth/email-change.ts";
import { ZJsonTextSchema } from "@graffiti/shared/utils/json-text.ts";
import { and, eq, gt, like, ne, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import { createElement } from "react";
import { z } from "zod";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import { isUniqueViolation } from "../../../db/errors";
import {
  estateMembers,
  envelopes,
  sessions,
  users,
  userSecurityAuditLogs,
  verifications,
} from "../../../db/schema/index";
import { linkRecipientsToAccounts } from "../../tools/esignature/signing/link-recipients.server";
import { assertRateLimit } from "../rate-limit/rate-limit-middleware";
import { confirmEmailChangeRateLimit, sendEmailChangeRateLimit } from "../rate-limit/rate-limits";
import { getActiveMembership, ownActiveMembership } from "../team/get-active-team";
import { isInviteForEmail, isPendingInvite } from "../team/pending-invite";
import { isBlockedEmail } from "../user/is-blocked-email";

const changeKey = (userId: number) => `email-change:${userId}`;
const createCode = () => String(randomInt(0, 100_000_000)).padStart(8, "0");

export const requestEmailChange = async ({
  adminId,
  id,
  email,
  ip,
}: {
  adminId: number;
  id: number;
  email: string;
  ip: string | undefined;
}) => {
  const admin = await getActiveMembership(adminId);
  if (!admin || !hasPermission(admin, "people.manage")) {
    throw new AppError(AppErrorCode.FORBIDDEN);
  }
  assertRateLimit(await sendEmailChangeRateLimit.check({ identifier: String(id), ip }));
  if (await isBlockedEmail(email)) {
    throw unavailable();
  }
  const proof = { email, currentCode: createCode(), token: nanoid(32) };
  const { currentEmail, requestId } = await db.transaction(async (tx) => {
    const member = await lockMember(tx, id, admin.estateId);
    await checkAddress(tx, email);
    const identifier = changeKey(id);
    await tx.delete(verifications).where(eq(verifications.identifier, identifier));
    const now = new Date();
    const [request] = await tx
      .insert(verifications)
      .values({
        identifier,
        value: verificationValue(member, proof),
        createdAt: now,
        expiresAt: new Date(now.getTime() + EMAIL_CHANGE_MINUTES * 60_000),
      })
      .returning({
        id: verifications.id,
      });
    return { currentEmail: member.email, requestId: request.id };
  });

  try {
    await sendMail({
      to: { address: currentEmail, name: "" },
      subject: "Approve your Graffiti email change",
      react: createElement(EmailChangeTemplate, {
        code: proof.currentCode,
        newEmail: email,
        expiresInMinutes: EMAIL_CHANGE_MINUTES,
      }),
    });
    await sendMail({
      to: { address: email, name: "" },
      subject: "Verify your new Graffiti email",
      react: createElement(EmailChangeTemplate, {
        confirmationUrl: getAppUrl() + "/settings?emailChange=" + proof.token,
        expiresInMinutes: EMAIL_CHANGE_MINUTES,
      }),
    });
  } catch (error) {
    await db.delete(verifications).where(eq(verifications.id, requestId));
    throw error;
  }
};

export const confirmEmailChange = async ({
  userId,
  sessionId,
  proof,
  metadata,
}: {
  userId: number;
  sessionId: number;
  proof: EmailChangeProof;
  metadata: ApiRequestMetadata;
}) => {
  const { ipAddress, userAgent } = metadata.requestMetadata;
  assertRateLimit(
    await confirmEmailChangeRateLimit.check({ identifier: String(userId), ip: ipAddress }),
  );
  if (await isBlockedEmail(proof.email)) {
    throw unavailable();
  }
  try {
    return await db.transaction(async (tx) => {
      const member = await lockMember(tx, userId);
      const [used] = await tx
        .delete(verifications)
        .where(
          and(
            eq(verifications.identifier, changeKey(userId)),
            eq(verifications.value, verificationValue(member, proof)),
            gt(verifications.expiresAt, new Date()),
          ),
        )
        .returning({
          id: verifications.id,
        });
      if (!used) {
        throw new AppError(AppErrorCode.INVALID_REQUEST, {
          message: "Check the code or ask an admin to send a new link.",
        });
      }
      await checkAddress(tx, proof.email);
      // Pending requests can still be matched by address. Keep them attached to this account across later changes.
      const memberInEstate = sql`${envelopes.estateId} = ${member.estateId} and ${users.id} = ${userId}`;
      await linkRecipientsToAccounts(tx, memberInEstate);
      const [updated] = await tx
        .update(users)
        .set({
          email: proof.email,
          emailVerified: true,
        })
        .where(eq(users.id, userId))
        .returning({
          id: users.id,
          email: users.email,
          name: users.name,
        });
      await linkRecipientsToAccounts(tx, memberInEstate);
      // Better Auth keys outstanding reset links by user id, so they would still work from the old inbox.
      await tx
        .delete(verifications)
        .where(
          and(
            like(verifications.identifier, "reset-password:%"),
            eq(verifications.value, String(userId)),
          ),
        );
      await tx.delete(sessions).where(and(eq(sessions.userId, userId), ne(sessions.id, sessionId)));
      await tx.insert(userSecurityAuditLogs).values({
        userId,
        type: UserSecurityAuditLogType.ACCOUNT_PROFILE_UPDATE,
        ipAddress,
        userAgent,
      });
      return updated;
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw unavailable();
    }
    throw error;
  }
};

// Serialize replacement and redemption even when there isn't a verification row to lock yet.
const lockMember = async (tx: Tx, userId: number, estateId?: number) => {
  const [member] = await tx
    .select({
      memberId: estateMembers.id,
      estateId: estateMembers.estateId,
      email: users.email,
      banned: users.banned,
      verified: users.emailVerified,
    })
    .from(users)
    .innerJoin(estateMembers, eq(users.id, estateMembers.userId))
    .where(
      and(
        ownActiveMembership(userId),
        estateId === undefined ? undefined : eq(estateMembers.estateId, estateId),
      ),
    )
    .for("update");
  if (!member || member.banned || !member.verified) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }
  return member;
};

const ZStoredChange = ZEmailChangeSchema.extend({
  linkHash: z.string(),
  proofHash: z.string(),
});

const verificationValue = (member: { memberId: string; email: string }, proof: EmailChangeProof) =>
  JSON.stringify({
    email: proof.email,
    linkHash: hashString(proof.token),
    proofHash: hashString(
      JSON.stringify([member.memberId, member.email, proof.email, proof.currentCode, proof.token]),
    ),
  });

// Opening the email, including a mail scanner's visit, must never consume the request.
export const readEmailChange = async (userId: number, token: string) => {
  if (!ZEmailChangeToken.safeParse(token).success) {
    return null;
  }
  const request = await db.query.verifications.findFirst({
    where: and(
      eq(verifications.identifier, changeKey(userId)),
      gt(verifications.expiresAt, new Date()),
    ),
    columns: {
      value: true,
    },
  });
  const result = ZJsonTextSchema.pipe(ZStoredChange).safeParse(request?.value);
  return result.success && result.data.linkHash === hashString(token)
    ? { email: result.data.email, token }
    : null;
};

const unavailable = () =>
  new AppError(AppErrorCode.ALREADY_EXISTS, {
    message: "Choose another email. This address is unavailable.",
  });

const checkAddress = async (tx: Tx, email: string) => {
  const existing = await tx.query.users.findFirst({
    where: eq(sql`lower(${users.email})`, email),
    columns: {
      id: true,
    },
  });
  const invite = await tx.query.estateMemberInvites.findFirst({
    where: and(isInviteForEmail(email), isPendingInvite()),
    columns: {
      id: true,
    },
  });
  if (existing || invite) {
    throw unavailable();
  }
};
