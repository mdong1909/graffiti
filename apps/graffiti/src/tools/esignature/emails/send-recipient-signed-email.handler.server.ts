import { sendMail } from "@graffiti/email/mailer";
import { DocumentRecipientSignedEmailTemplate } from "@graffiti/email/templates/document-recipient-signed";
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
import { buildEnvelopeIdWhere } from "./envelope-id-where.server";
import type { TSendRecipientSignedEmailJobDefinition } from "./send-recipient-signed-email.server";

export const run = async ({
  payload,
  io,
}: {
  payload: TSendRecipientSignedEmailJobDefinition;
  io: JobRunIO;
}) => {
  const { envelopeId, recipientId } = payload;

  const envelope = await db.query.envelopes.findFirst({
    where: (envelope) =>
      and(
        buildEnvelopeIdWhere(
          unsafeBuildEnvelopeIdQuery(
            {
              type: "envelopeId",
              id: envelopeId,
            },
            EnvelopeType.DOCUMENT,
          ),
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
      user: {
        columns: {
          id: true,
          email: true,
          name: true,
        },
      },
      documentMeta: true,
    },
  });

  if (!envelope) {
    throw new Error("Document not found");
  }

  if (envelope.recipients.length === 0) {
    throw new Error("Document has no recipients");
  }

  const isRecipientSignedEmailEnabled = extractDerivedDocumentEmailSettings(
    envelope.documentMeta,
  ).recipientSigned;

  if (!isRecipientSignedEmailEnabled) {
    return;
  }

  const [recipient] = envelope.recipients;
  const { email: recipientEmail, name: recipientName } = recipient;
  const { user: owner } = envelope;

  const recipientReference = recipientName || recipientEmail;

  // Don't send notification if the owner is the one who signed.
  if (owner.email === recipientEmail || !isRecipientEmailValidForSending(recipient)) {
    return;
  }

  const assetBaseUrl = getAppUrl() || "http://localhost:3000";

  const template = createElement(DocumentRecipientSignedEmailTemplate, {
    documentName: envelope.title,
    recipientName,
    recipientEmail,
    assetBaseUrl,
  });

  await io.runTask("send-recipient-signed-email", async () => {
    await sendMail({
      to: {
        name: owner.name ?? "",
        address: owner.email,
      },
      subject: `${recipientReference} has signed "${envelope.title}"`,
      react: template,
    });
  });
};
