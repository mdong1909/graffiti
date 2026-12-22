import { db } from "@graffiti/db";
import {
  EnvelopeType,
  ReadStatus,
  RecipientRole,
  SendStatus,
  SigningStatus,
} from "@graffiti/db/enums";
import { sendMail } from "@graffiti/email/mailer";
import { DocumentCancelTemplate } from "@graffiti/email/templates/document-cancel";
import { isRecipientEmailValidForSending } from "@graffiti/lib/utils/recipients";
import { createElement } from "react";

import { getAppUrl } from "../../../constants/app";
import { AppError, AppErrorCode } from "../../../errors/app-error";
import { getEmailContext } from "../../../server-only/email/get-email-context";
import { recordTeamUsage } from "../../../server-only/team/record-team-usage";
import { extractDerivedDocumentEmailSettings } from "../../../types/document-email";
import { unsafeBuildEnvelopeIdQuery } from "../../../utils/envelope";
import type { JobRunIO } from "../../client/_internal/job";
import { buildEnvelopeIdWhere } from "../_envelope-id-where";
import type { TSendDocumentCancelledEmailsJobDefinition } from "./send-document-cancelled-emails";

export const run = async ({
  payload,
  io,
}: {
  payload: TSendDocumentCancelledEmailsJobDefinition;
  io: JobRunIO;
}) => {
  const { envelopeId, cancellationReason } = payload;

  const envelope = await db.query.envelopes.findFirst({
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
          banned: true,
        },
      },
      documentMeta: true,
      recipients: true,
      team: {
        columns: {
          name: true,
          url: true,
        },
        with: {
          teamEmail: true,
        },
      },
    },
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: "Envelope not found" });
  }

  const { replyToEmail, teamId, emailsDisabled } = await getEmailContext({
    emailType: "RECIPIENT",
    source: {
      type: "team",
      teamId: envelope.teamId,
    },
    meta: envelope.documentMeta,
  });

  const { documentMeta, user: documentOwner } = envelope;

  // Don't send cancellation emails if the team has email sending disabled or the owner is disabled (e.g. banned).
  if (emailsDisabled || documentOwner.banned) {
    return;
  }

  // Check if document cancellation emails are enabled
  const isEmailEnabled = extractDerivedDocumentEmailSettings(documentMeta).documentDeleted;

  if (!isEmailEnabled) {
    return;
  }

  // Send cancellation emails to recipients who have been sent the document or viewed it.
  // CC recipients are excluded because they were never actually emailed about the document
  // (CC recipients are created with sendStatus=SENT by default but never receive a signing
  // invitation), so notifying them about a cancellation they never knew about is unsolicited.
  const recipientsToNotify = envelope.recipients.filter(
    (recipient) =>
      recipient.role !== RecipientRole.CC &&
      (recipient.sendStatus === SendStatus.SENT || recipient.readStatus === ReadStatus.OPENED) &&
      recipient.signingStatus !== SigningStatus.REJECTED &&
      isRecipientEmailValidForSending(recipient),
  );

  await io.runTask("send-cancellation-emails", async () => {
    await Promise.all(
      recipientsToNotify.map(async (recipient) => {
        await recordTeamUsage({
          teamId,
          type: "email",
          count: 1,
        });

        const template = createElement(DocumentCancelTemplate, {
          documentName: envelope.title,
          inviterName: documentOwner.name || undefined,
          inviterEmail: documentOwner.email,
          assetBaseUrl: getAppUrl(),
          cancellationReason: cancellationReason || "The document has been cancelled.",
        });

        await sendMail({
          to: {
            name: recipient.name,
            address: recipient.email,
          },
          replyTo: replyToEmail,
          subject: `Document "${envelope.title}" Cancelled`,
          react: template,
        });
      }),
    );
  });
};
