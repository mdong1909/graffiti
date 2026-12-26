import type { JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { SigningStatus } from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { and, eq, isNull, lte, notInArray } from "drizzle-orm";

import { db } from "../../../../db/client";
import { documentAuditLogs, recipients } from "../../../../db/schema/index";
import { tellOfExpiry } from "../tell.server";
import type { TProcessRecipientExpiredJobDefinition } from "./process-recipient-expired.server";

export const run = async ({
  payload,
  io,
}: {
  payload: TProcessRecipientExpiredJobDefinition;
  io: JobRunIO;
}) => {
  const { recipientId } = payload;

  // Atomic idempotency guard — only one concurrent worker wins.
  // Wrapping in runTask caches the result so that on retry the claim is not
  // re-evaluated and subsequent steps can still proceed.
  const claimedCount = await io.runTask("claim-recipient", async () => {
    const claimed = await db
      .update(recipients)
      .set({ expirationNotifiedAt: new Date() })
      .where(
        and(
          eq(recipients.id, recipientId),
          isNull(recipients.expirationNotifiedAt),
          // A resend or a replacement since the sweep gives a new deadline.
          lte(recipients.expiresAt, new Date()),
          notInArray(recipients.signingStatus, [SigningStatus.SIGNED, SigningStatus.REJECTED]),
        ),
      )
      .returning({ id: recipients.id });

    return claimed.length;
  });

  if (claimedCount === 0) {
    io.logger.info(`Recipient ${recipientId} already processed or no longer eligible, skipping`);
    return;
  }

  // Re-fetch after claiming so that expirationNotifiedAt reflects the updated value.
  const recipient = await db.query.recipients.findFirst({
    where: eq(recipients.id, recipientId),
  });

  if (!recipient) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: "Recipient not found" });
  }

  io.logger.info(
    `Recipient ${recipientId} (${recipient.email}) expired on envelope ${recipient.envelopeId}`,
  );

  // Create audit log entry — wrapped so a retry skips this if it already succeeded.
  await io.runTask("create-audit-log", async () => {
    await db.transaction(async (tx) => {
      await tx.insert(documentAuditLogs).values(
        createDocumentAuditLogData({
          type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_EXPIRED,
          envelopeId: recipient.envelopeId,
          data: {
            recipientEmail: recipient.email,
            recipientName: recipient.name,
            recipientId: recipient.id,
          },
        }),
      );
      await tellOfExpiry(tx, recipient);
    });
  });

  // Trigger email notification to the document owner.
  await io.triggerJob("send-owner-recipient-expired-email", {
    name: "send.owner.recipient.expired.email",
    payload: {
      recipientId: recipient.id,
      envelopeId: recipient.envelopeId,
    },
  });
};
