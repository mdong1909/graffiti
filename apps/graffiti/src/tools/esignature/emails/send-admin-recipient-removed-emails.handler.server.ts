import { sendMail } from "@graffiti/email/mailer";
import { RecipientRemovedByAdminEmailTemplate } from "@graffiti/email/templates/recipient-removed-by-admin";
import type { JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { isRecipientEmailValidForSending } from "@graffiti/shared/utils/recipients.ts";
import { eq } from "drizzle-orm";
import { createElement } from "react";

import { db } from "../../../../db/client";
import { envelopes } from "../../../../db/schema/index";
import type { TSendAdminRecipientRemovedEmailsJobDefinition } from "./send-admin-recipient-removed-emails.server";

export const run = async ({
  payload,
  io,
}: {
  payload: TSendAdminRecipientRemovedEmailsJobDefinition;
  io: JobRunIO;
}) => {
  const { envelopeId, recipientEmail, recipientName } = payload;

  const envelope = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, envelopeId),
    with: {
      documentMeta: true,
      user: {
        columns: {
          email: true,
          name: true,
        },
      },
    },
  });

  // Envelope may have been deleted since enqueueing, don't retry forever.
  if (!envelope) {
    return;
  }

  const assetBaseUrl = getAppUrl() || "http://localhost:3000";

  const ownerEmail = envelope.user.email;

  if (!isRecipientEmailValidForSending({ email: ownerEmail })) {
    return;
  }

  const ownerTemplate = createElement(RecipientRemovedByAdminEmailTemplate, {
    documentName: envelope.title,
    recipientName,
    recipientEmail,
    assetBaseUrl,
  });

  await io.runTask("send-admin-recipient-removed-email-owner", async () => {
    await sendMail({
      to: {
        address: ownerEmail,
        name: envelope.user.name || "",
      },
      subject: "A recipient has been removed from your document",
      react: ownerTemplate,
    });
  });
};
