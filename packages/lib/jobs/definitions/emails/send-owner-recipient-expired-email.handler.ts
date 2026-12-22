import { db } from "@graffiti/db";
import { envelopes, recipients } from "@graffiti/db/schema";
import { sendMail } from "@graffiti/email/mailer";
import { RecipientExpiredTemplate } from "@graffiti/email/templates/recipient-expired";
import { and, eq } from "drizzle-orm";
import { createElement } from "react";

import { getAppUrl } from "../../../constants/app";
import { getEmailContext } from "../../../server-only/email/get-email-context";
import { extractDerivedDocumentEmailSettings } from "../../../types/document-email";
import { formatDocumentsPath } from "../../../utils/teams";
import type { JobRunIO } from "../../client/_internal/job";
import type { TSendOwnerRecipientExpiredEmailJobDefinition } from "./send-owner-recipient-expired-email";

export const run = async ({
  payload,
  io,
}: {
  payload: TSendOwnerRecipientExpiredEmailJobDefinition;
  io: JobRunIO;
}) => {
  const { recipientId, envelopeId } = payload;

  const envelope = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, envelopeId),
    with: {
      user: {
        columns: {
          id: true,
          email: true,
          name: true,
        },
      },
      documentMeta: true,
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
    throw new Error(`Envelope ${envelopeId} not found`);
  }

  const recipient = await db.query.recipients.findFirst({
    where: and(eq(recipients.id, recipientId), eq(recipients.envelopeId, envelopeId)),
  });

  if (!recipient) {
    throw new Error(`Recipient ${recipientId} not found on envelope ${envelopeId}`);
  }

  const { documentMeta, user: documentOwner } = envelope;

  const isEmailEnabled = extractDerivedDocumentEmailSettings(documentMeta).ownerRecipientExpired;

  if (!isEmailEnabled) {
    return;
  }

  const { branding, emailsDisabled } = await getEmailContext({
    emailType: "RECIPIENT",
    source: {
      type: "team",
      teamId: envelope.teamId,
    },
    meta: documentMeta,
  });

  // Don't send any emails if the team has email sending disabled.
  if (emailsDisabled) {
    return;
  }

  const documentLink = `${getAppUrl()}${formatDocumentsPath(envelope.team.url)}/${envelope.id}`;

  const template = createElement(RecipientExpiredTemplate, {
    documentName: envelope.title,
    recipientName: recipient.name || recipient.email,
    recipientEmail: recipient.email,
    documentLink,
    assetBaseUrl: getAppUrl(),
  });

  await io.runTask("send-owner-recipient-expired-email", async () => {
    await sendMail({
      to: {
        name: documentOwner.name || "",
        address: documentOwner.email,
      },
      subject: `Signing window expired for "${recipient.name || recipient.email}" on "${envelope.title}"`,
      react: template,
      branding,
    });
  });
};
