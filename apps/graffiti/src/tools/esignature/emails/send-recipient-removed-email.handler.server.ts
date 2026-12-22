import { sendMail } from "@graffiti/email/mailer";
import { RecipientRemovedFromDocumentTemplate } from "@graffiti/email/templates/recipient-removed-from-document";
import type { JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { extractDerivedDocumentEmailSettings } from "@graffiti/shared/types/document-email.ts";
import { isRecipientEmailValidForSending } from "@graffiti/shared/utils/recipients.ts";
import { eq } from "drizzle-orm";
import { createElement } from "react";

import { db } from "../../../../db/client";
import { envelopes } from "../../../../db/schema/index";
import { getEmailContext } from "../../../server/email/get-email-context";
import { recordTeamUsage } from "../../../server/team/record-team-usage";
import type { TSendRecipientRemovedEmailJobDefinition } from "./send-recipient-removed-email.server";

export const run = async ({
  payload,
  io,
}: {
  payload: TSendRecipientRemovedEmailJobDefinition;
  io: JobRunIO;
}) => {
  const { envelopeId, recipientEmail, recipientName, inviterName } = payload;

  const envelope = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, envelopeId),
    with: {
      documentMeta: true,
    },
  });

  // The envelope may have been deleted between the recipient removal and this
  // job running. Treat as a no-op so the job doesn't retry forever.
  if (!envelope || !recipientEmail || !isRecipientEmailValidForSending({ email: recipientEmail })) {
    return;
  }

  // Re-checked at send time (not just at enqueue) so the email honors the
  // document's current "recipient removed" setting.
  const isRecipientRemovedEmailEnabled = extractDerivedDocumentEmailSettings(
    envelope.documentMeta,
  ).recipientRemoved;

  if (!isRecipientRemovedEmailEnabled) {
    return;
  }

  const { replyToEmail, teamId, emailsDisabled } = await getEmailContext({
    emailType: "RECIPIENT",
    source: {
      type: "team",
      teamId: envelope.teamId,
    },
    meta: envelope.documentMeta,
  });

  // Don't send the removal email if the team has email sending disabled.
  if (emailsDisabled) {
    return;
  }

  await recordTeamUsage({
    teamId,
    type: "email",
    count: 1,
  });

  const assetBaseUrl = getAppUrl() || "http://localhost:3000";

  const template = createElement(RecipientRemovedFromDocumentTemplate, {
    documentName: envelope.title,
    inviterName: inviterName || undefined,
    assetBaseUrl,
  });

  await io.runTask("send-recipient-removed-email", async () => {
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
};
