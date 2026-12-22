import { sendMail } from "@graffiti/email/mailer";
import { DocumentPendingEmailTemplate } from "@graffiti/email/templates/document-pending";
import type { JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { extractDerivedDocumentEmailSettings } from "@graffiti/shared/types/document-email.ts";
import { unsafeBuildEnvelopeIdQuery } from "@graffiti/shared/utils/envelope.ts";
import { isRecipientEmailValidForSending } from "@graffiti/shared/utils/recipients.ts";
import { and, eq, exists } from "drizzle-orm";
import { createElement } from "react";

import { db } from "../../../../db/client";
import { recipients } from "../../../../db/schema/index";
import { getEmailContext } from "../../../server/email/get-email-context";
import { buildEnvelopeIdWhere } from "./envelope-id-where.server";
import type { TSendDocumentPendingEmailJobDefinition } from "./send-document-pending-email.server";

export const run = async ({
  payload,
}: {
  payload: TSendDocumentPendingEmailJobDefinition;
  io: JobRunIO;
}) => {
  const { envelopeId, recipientId } = payload;

  const envelope = await db.query.envelopes.findFirst({
    where: (envelope) =>
      and(
        buildEnvelopeIdWhere(
          unsafeBuildEnvelopeIdQuery({ type: "envelopeId", id: envelopeId }, EnvelopeType.DOCUMENT),
        ),
        exists(
          db
            .select({ id: recipients.id })
            .from(recipients)
            .where(and(eq(recipients.envelopeId, envelope.id), eq(recipients.id, recipientId))),
        ),
      ),
    with: {
      recipients: {
        where: eq(recipients.id, recipientId),
      },
      documentMeta: true,
    },
  });

  if (!envelope || envelope.recipients.length === 0) {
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

  // Don't send any emails if the team has email sending disabled.
  if (emailsDisabled) {
    return;
  }

  const isDocumentPendingEmailEnabled = extractDerivedDocumentEmailSettings(
    envelope.documentMeta,
  ).documentPending;

  if (!isDocumentPendingEmailEnabled) {
    return;
  }

  const [recipient] = envelope.recipients;

  const { email, name } = recipient;

  // Skip sending email if recipient has no email address
  if (!isRecipientEmailValidForSending(recipient)) {
    return;
  }

  const assetBaseUrl = getAppUrl() || "http://localhost:3000";

  const template = createElement(DocumentPendingEmailTemplate, {
    documentName: envelope.title,
    assetBaseUrl,
  });

  await sendMail({
    to: {
      address: email,
      name,
    },
    replyTo: replyToEmail,
    subject: "Waiting for others to complete signing",
    react: template,
  });
};
