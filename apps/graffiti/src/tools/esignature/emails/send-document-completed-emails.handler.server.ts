import { sendMail } from "@graffiti/email/mailer";
import { DocumentCompletedEmailTemplate } from "@graffiti/email/templates/document-completed";
import { toBuffer } from "@graffiti/server/buffer.ts";
import type { JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";
import { getFileServerSide } from "@graffiti/server/upload/get-file.ts";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { DocumentSource, EnvelopeType, RecipientRole } from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { extractDerivedDocumentEmailSettings } from "@graffiti/shared/types/document-email.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { removePdfExtension, unsafeBuildEnvelopeIdQuery } from "@graffiti/shared/utils/envelope.ts";
import { isRecipientEmailValidForSending } from "@graffiti/shared/utils/recipients.ts";
import { renderCustomEmailTemplate } from "@graffiti/shared/utils/render-custom-email-template.ts";
import { formatDocumentsPath } from "@graffiti/shared/utils/teams.ts";
import { createElement } from "react";

import { db } from "../../../../db/client";
import { documentAuditLogs } from "../../../../db/schema/index";
import { getEmailContext } from "../../../server/email/get-email-context";
import { recordTeamUsage } from "../../../server/team/record-team-usage";
import { buildEnvelopeIdWhere } from "./envelope-id-where.server";
import type { TSendDocumentCompletedEmailsJobDefinition } from "./send-document-completed-emails.server";

export const run = async ({
  payload,
  io,
}: {
  payload: TSendDocumentCompletedEmailsJobDefinition;
  io: JobRunIO;
}) => {
  const { envelopeId, requestMetadata } = payload;

  const envelope = await db.query.envelopes.findFirst({
    where: buildEnvelopeIdWhere(
      unsafeBuildEnvelopeIdQuery({ type: "envelopeId", id: envelopeId }, EnvelopeType.DOCUMENT),
    ),
    with: {
      envelopeItems: {
        with: {
          documentData: {
            columns: {
              type: true,
              id: true,
              data: true,
            },
          },
        },
      },
      documentMeta: true,
      recipients: true,
      user: {
        columns: {
          id: true,
          email: true,
          name: true,
          banned: true,
          createdAt: true,
          twoFactorEnabled: true,
        },
      },
      team: {
        columns: {
          id: true,
          url: true,
          name: true,
        },
      },
    },
  });

  if (!envelope) {
    throw new Error("Document not found");
  }

  const isDirectTemplate = envelope?.source === DocumentSource.TEMPLATE_DIRECT_LINK;

  if (envelope.recipients.length === 0) {
    throw new Error("Document has no recipients");
  }

  const { replyToEmail, teamId, emailsDisabled } = await getEmailContext({
    emailType: "RECIPIENT",
    source: {
      type: "team",
      teamId: envelope.teamId,
    },
    meta: envelope.documentMeta,
  });

  // Don't send completion emails if the team has email sending disabled or the owner is disabled (e.g. banned).
  if (envelope.user.banned || emailsDisabled) {
    return;
  }

  const { user: owner } = envelope;

  const emailSettings = extractDerivedDocumentEmailSettings(envelope.documentMeta);
  const isDocumentCompletedEmailEnabled = emailSettings.documentCompleted;
  const isOwnerDocumentCompletedEmailEnabled = emailSettings.ownerDocumentCompleted;

  // Send email to document owner if:
  // 1. Owner document completed emails are enabled AND
  // 2. Either:
  //    - The owner is not a recipient, OR
  //    - Recipient emails are disabled
  const shouldEmailOwner =
    isOwnerDocumentCompletedEmailEnabled &&
    (!envelope.recipients.some((recipient) => recipient.email === owner.email) ||
      !isDocumentCompletedEmailEnabled);

  const recipientsToNotify = isDocumentCompletedEmailEnabled
    ? envelope.recipients.filter((recipient) => isRecipientEmailValidForSending(recipient))
    : [];

  const completedDocumentEmailAttachments = await Promise.all(
    envelope.envelopeItems.map(async (envelopeItem) => {
      const file = await getFileServerSide(envelopeItem.documentData);

      return {
        filename: `${removePdfExtension(envelopeItem.title)}.pdf`,
        content: toBuffer(file),
        contentType: "application/pdf",
      };
    }),
  );

  const assetBaseUrl = getAppUrl() || "http://localhost:3000";

  let documentOwnerDownloadLink = `${getAppUrl()}${formatDocumentsPath(envelope.team?.url)}/${envelope.id}`;

  if (envelope.team?.url) {
    documentOwnerDownloadLink = `${getAppUrl()}/t/${envelope.team.url}/documents/${envelope.id}`;
  }

  // Each delivery is its own durable step, keyed by who it goes to: a failed send is retried on its
  // own, and a restarted run does not resend mail that already went out.
  if (shouldEmailOwner) {
    await io.runTask("send-owner-completed-email", async () => {
      const template = createElement(DocumentCompletedEmailTemplate, {
        documentName: envelope.title,
        assetBaseUrl,
        downloadLink: documentOwnerDownloadLink,
      });

      await sendMail({
        to: [
          {
            name: owner.name || "",
            address: owner.email,
          },
        ],
        replyTo: replyToEmail,
        subject: "Signing Complete!",
        react: template,
        attachments: completedDocumentEmailAttachments,
      });

      await db.insert(documentAuditLogs).values(
        createDocumentAuditLogData({
          type: DOCUMENT_AUDIT_LOG_TYPE.EMAIL_SENT,
          envelopeId: envelope.id,
          user: null,
          requestMetadata,
          data: {
            emailType: "DOCUMENT_COMPLETED",
            recipientEmail: owner.email,
            recipientName: owner.name ?? "",
            recipientId: owner.id,
            recipientRole: "OWNER",
            isResending: false,
          },
        }),
      );
    });
  }

  await Promise.all(
    recipientsToNotify.map(async (recipient) =>
      io.runTask(`send-recipient-completed-email-${recipient.id}`, async () => {
        // A CC recipient never asked to be part of this document, so their completion
        // email counts towards the team's email stats.
        if (recipient.role === RecipientRole.CC) {
          await recordTeamUsage({
            teamId,
            type: "email",
            count: 1,
          });
        }

        const customEmailTemplate = {
          "signer.name": recipient.name,
          "signer.email": recipient.email,
          "document.name": envelope.title,
        };

        const downloadLink = `${getAppUrl()}/sign/${recipient.token}/complete`;
        const reportUrl =
          recipient.role === RecipientRole.CC
            ? `${getAppUrl()}/report/${recipient.token}`
            : undefined;

        const template = createElement(DocumentCompletedEmailTemplate, {
          documentName: envelope.title,
          assetBaseUrl,
          downloadLink: recipient.email === owner.email ? documentOwnerDownloadLink : downloadLink,
          customBody:
            isDirectTemplate && envelope.documentMeta?.message
              ? renderCustomEmailTemplate(envelope.documentMeta.message, customEmailTemplate)
              : undefined,
          reportUrl,
        });

        await sendMail({
          to: [
            {
              name: recipient.name,
              address: recipient.email,
            },
          ],
          replyTo: replyToEmail,
          subject:
            isDirectTemplate && envelope.documentMeta?.subject
              ? renderCustomEmailTemplate(envelope.documentMeta.subject, customEmailTemplate)
              : "Signing Complete!",
          react: template,
          attachments: completedDocumentEmailAttachments,
        });

        await db.insert(documentAuditLogs).values(
          createDocumentAuditLogData({
            type: DOCUMENT_AUDIT_LOG_TYPE.EMAIL_SENT,
            envelopeId: envelope.id,
            user: null,
            requestMetadata,
            data: {
              emailType: "DOCUMENT_COMPLETED",
              recipientEmail: recipient.email,
              recipientName: recipient.name,
              recipientId: recipient.id,
              recipientRole: recipient.role,
              isResending: false,
            },
          }),
        );
      }),
    ),
  );
};
