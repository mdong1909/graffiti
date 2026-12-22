import { sendMail } from "@graffiti/email/mailer";
import { DocumentRejectedEmail } from "@graffiti/email/templates/document-rejected";
import { DocumentRejectionConfirmedEmail } from "@graffiti/email/templates/document-rejection-confirmed";
import type { JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { EnvelopeType, SendStatus, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { extractDerivedDocumentEmailSettings } from "@graffiti/shared/types/document-email.ts";
import { unsafeBuildEnvelopeIdQuery } from "@graffiti/shared/utils/envelope.ts";
import { isRecipientEmailValidForSending } from "@graffiti/shared/utils/recipients.ts";
import { formatDocumentsPath } from "@graffiti/shared/utils/teams.ts";
import { and, eq } from "drizzle-orm";
import { createElement } from "react";

import { db } from "../../../../db/client";
import { recipients } from "../../../../db/schema/index";
import { getEmailContext } from "../../../server/email/get-email-context";
import { buildEnvelopeIdWhere } from "./envelope-id-where.server";
import type { TSendSigningRejectionEmailsJobDefinition } from "./send-rejection-emails.server";

export const run = async ({
  payload,
  io,
}: {
  payload: TSendSigningRejectionEmailsJobDefinition;
  io: JobRunIO;
}) => {
  const { envelopeId, recipientId } = payload;

  const [envelope, recipient] = await Promise.all([
    db.query.envelopes.findFirst({
      where: buildEnvelopeIdWhere(
        unsafeBuildEnvelopeIdQuery(
          {
            type: "envelopeId",
            id: envelopeId,
          },
          EnvelopeType.DOCUMENT,
        ),
      ),
      with: {
        user: {
          columns: {
            id: true,
            email: true,
            name: true,
            createdAt: true,
            twoFactorEnabled: true,
          },
        },
        documentMeta: true,
        recipients: {
          columns: {
            email: true,
          },
        },
        team: {
          columns: {
            id: true,
            name: true,
            url: true,
          },
          with: {
            teamEmail: true,
          },
        },
      },
    }),
    db.query.recipients.findFirst({
      where: and(
        eq(recipients.id, recipientId),
        eq(recipients.signingStatus, SigningStatus.REJECTED),
      ),
    }),
  ]);

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: "Envelope not found" });
  }

  if (!recipient) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: "Recipient not found" });
  }

  const { user: documentOwner } = envelope;

  const isEmailEnabled = extractDerivedDocumentEmailSettings(
    envelope.documentMeta,
  ).recipientSigningRequest;

  if (!isEmailEnabled) {
    return;
  }

  const { replyToEmail, emailsDisabled } = await getEmailContext({
    emailType: "RECIPIENT",
    source: {
      type: "team",
      teamId: envelope.teamId,
    },
    meta: envelope.documentMeta,
  });

  // Send confirmation email to the recipient who rejected.
  // Skipped when the team has email sending disabled, since this is sent on its behalf.
  // The owner notification below intentionally uses the internal Graffiti email, so it still sends.
  const shouldEmailRecipient = !emailsDisabled && isRecipientEmailValidForSending(recipient);

  if (shouldEmailRecipient) {
    await io.runTask("send-rejection-confirmation-email", async () => {
      const recipientTemplate = createElement(DocumentRejectionConfirmedEmail, {
        recipientName: recipient.name,
        documentName: envelope.title,
        documentOwnerName: envelope.user.name || envelope.user.email,
        reason: recipient.rejectionReason || "",
        assetBaseUrl: getAppUrl(),
      });

      await sendMail({
        to: {
          name: recipient.name,
          address: recipient.email,
        },
        replyTo: replyToEmail,
        subject: `Document "${envelope.title}" - Rejection Confirmed`,
        react: recipientTemplate,
      });
    });
  }

  // Send notification email to document owner
  await io.runTask("send-owner-notification-email", async () => {
    const ownerTemplate = createElement(DocumentRejectedEmail, {
      recipientName: recipient.name,
      documentName: envelope.title,
      documentUrl: `${getAppUrl()}${formatDocumentsPath(envelope.team?.url)}/${envelope.id}`,
      rejectionReason: recipient.rejectionReason || "",
      assetBaseUrl: getAppUrl(),
    });

    await sendMail({
      to: {
        name: documentOwner.name || "",
        address: documentOwner.email,
      },
      subject: `Document "${envelope.title}" - Rejected by ${recipient.name}`,
      react: ownerTemplate,
    });
  });

  await io.runTask("update-recipient", async () => {
    await db
      .update(recipients)
      .set({
        sendStatus: SendStatus.SENT,
      })
      .where(eq(recipients.id, recipient.id));
  });
};
