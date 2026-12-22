import { sendMail } from "@graffiti/email/mailer";
import { RecipientRemovedByAdminEmailTemplate } from "@graffiti/email/templates/recipient-removed-by-admin";
import type { JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { isRecipientEmailValidForSending } from "@graffiti/shared/utils/recipients.ts";
import { eq } from "drizzle-orm";
import { createElement } from "react";

import { db } from "../../../../db/client";
import { envelopes } from "../../../../db/schema/index";
import { getEmailContext } from "../../../server/email/get-email-context";
import { recordTeamUsage } from "../../../server/team/record-team-usage";
import type { TSendAdminRecipientRemovedEmailsJobDefinition } from "./send-admin-recipient-removed-emails.server";

export const run = async ({
  payload,
  io,
}: {
  payload: TSendAdminRecipientRemovedEmailsJobDefinition;
  io: JobRunIO;
}) => {
  const { envelopeId, recipientEmail, recipientName, notifyRecipient } = payload;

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

  const shouldNotifyRecipient =
    notifyRecipient && isRecipientEmailValidForSending({ email: recipientEmail });

  // The document's `recipientRemoved` email preference is intentionally ignored
  // for admin removals. Team email disabling still applies.
  if (shouldNotifyRecipient) {
    const { replyToEmail, teamId, emailsDisabled } = await getEmailContext({
      emailType: "RECIPIENT",
      source: {
        type: "team",
        teamId: envelope.teamId,
      },
      meta: envelope.documentMeta,
    });

    if (!emailsDisabled) {
      await recordTeamUsage({
        teamId,
        type: "email",
        count: 1,
      });

      const template = createElement(RecipientRemovedByAdminEmailTemplate, {
        audience: "recipient",
        documentName: envelope.title,
        recipientName,
        recipientEmail,
        assetBaseUrl,
      });

      await io.runTask("send-admin-recipient-removed-email-recipient", async () => {
        await sendMail({
          to: {
            address: recipientEmail,
            name: recipientName,
          },
          replyTo: replyToEmail,
          subject: "You have been removed from a document",
          react: template,
        });
      });
    }
  }

  const ownerEmail = envelope.user.email;

  if (!isRecipientEmailValidForSending({ email: ownerEmail })) {
    return;
  }

  const ownerTemplate = createElement(RecipientRemovedByAdminEmailTemplate, {
    audience: "owner",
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
