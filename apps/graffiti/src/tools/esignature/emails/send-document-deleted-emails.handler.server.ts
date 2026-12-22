import { sendMail } from "@graffiti/email/mailer";
import { DocumentCancelTemplate } from "@graffiti/email/templates/document-cancel";
import type { JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { isRecipientEmailValidForSending } from "@graffiti/shared/utils/recipients.ts";
import { createElement } from "react";

import { getEmailContext } from "../../../server/email/get-email-context";
import type { TSendDocumentDeletedEmailsJobDefinition } from "./send-document-deleted-emails.server";

export const run = async ({
  payload,
  io,
}: {
  payload: TSendDocumentDeletedEmailsJobDefinition;
  io: JobRunIO;
}) => {
  const { teamId, documentName, inviterName, inviterEmail, meta, recipients } = payload;

  if (recipients.length === 0) {
    return;
  }

  const { replyToEmail, emailsDisabled } = await getEmailContext({
    emailType: "RECIPIENT",
    source: {
      type: "team",
      teamId,
    },
    meta,
  });

  // Don't send cancellation emails if the team has email sending
  // disabled. Re-checked here (not just at enqueue time) because the org can be
  // disabled between the delete request and this job running.
  if (emailsDisabled) {
    return;
  }

  const assetBaseUrl = getAppUrl() || "http://localhost:3000";
  for (const recipient of recipients) {
    await io.runTask(`send-document-deleted-emails-${recipient.email}`, async () => {
      if (!isRecipientEmailValidForSending(recipient)) {
        return;
      }

      const template = createElement(DocumentCancelTemplate, {
        documentName,
        inviterName: inviterName || undefined,
        inviterEmail,
        assetBaseUrl,
      });

      await sendMail({
        to: {
          address: recipient.email,
          name: recipient.name,
        },
        replyTo: replyToEmail,
        subject: "Document Cancelled",
        react: template,
      });
    });
  }
};
