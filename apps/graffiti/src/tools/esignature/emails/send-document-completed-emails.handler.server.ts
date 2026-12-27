import { sendMail } from "@graffiti/email/mailer";
import { DocumentCompletedEmailTemplate } from "@graffiti/email/templates/document-completed";
import { toBuffer } from "@graffiti/server/buffer.ts";
import type { JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";
import { getFileServerSide } from "@graffiti/server/upload/get-file.ts";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { isSentByEmail } from "@graffiti/shared/utils/document.ts";
import { getEnvelopeItemPdfUrl } from "@graffiti/shared/utils/envelope-download.ts";
import { removePdfExtension, unsafeBuildEnvelopeIdQuery } from "@graffiti/shared/utils/envelope.ts";
import { isRecipientEmailValidForSending } from "@graffiti/shared/utils/recipients.ts";
import { createElement } from "react";

import { db } from "../../../../db/client";
import { documentAuditLogs } from "../../../../db/schema/index";
import { getEmailContext } from "../../../server/email/get-email-context";
import { recordTeamUsage } from "../../../server/team/record-team-usage";
import { formatFilePath } from "../../files/paths";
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
    where: buildEnvelopeIdWhere(unsafeBuildEnvelopeIdQuery({ type: "envelopeId", id: envelopeId })),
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

  if (envelope.recipients.length === 0) {
    throw new Error("Document has no recipients");
  }

  const { estateId, emailsDisabled } = await getEmailContext({ estateId: envelope.estateId });

  // Don't send completion emails if the team has email sending disabled or the owner is disabled (e.g. banned).
  if (envelope.user.banned || emailsDisabled) {
    return;
  }

  const { user: owner } = envelope;

  const shouldEmailRecipients = isSentByEmail(envelope.documentMeta);

  // The owner gets their own email unless they already get one as a recipient.
  const shouldEmailOwner =
    !shouldEmailRecipients ||
    !envelope.recipients.some((recipient) => recipient.email === owner.email);

  const recipientsToNotify = shouldEmailRecipients
    ? envelope.recipients.filter((recipient) => isRecipientEmailValidForSending(recipient))
    : [];

  const completedDocumentEmailAttachments = await Promise.all(
    envelope.envelopeItems.map(async (envelopeItem) => {
      const file = await getFileServerSide(envelopeItem.documentData);

      return {
        filename: `${removePdfExtension(envelopeItem.title)}_signed.pdf`,
        content: toBuffer(file),
        contentType: "application/pdf",
      };
    }),
  );

  const assetBaseUrl = getAppUrl() || "http://localhost:3000";

  const documentOwnerDownloadLink = `${getAppUrl()}${formatFilePath(envelope.envelopeItems[0].fileId)}`;

  const signedPdfLink = (token?: string) => {
    const url = new URL(
      getEnvelopeItemPdfUrl({
        type: "download",
        version: "signed",
        token,
        envelopeItem: envelope.envelopeItems[0],
      }),
      getAppUrl(),
    );
    url.searchParams.set("from", "email");
    if (!token) {
      url.searchParams.set("file", envelope.envelopeItems[0].fileId);
    }
    return url.href;
  };
  const subject = `Signed · ${envelope.title.replaceAll(/[\r\n]+/g, " ")}`;

  // Each delivery is its own durable step, keyed by who it goes to: a failed send is retried on its
  // own, and a restarted run does not resend mail that already went out.
  if (shouldEmailOwner) {
    await io.runTask("send-owner-completed-email", async () => {
      const template = (attached: boolean) =>
        createElement(DocumentCompletedEmailTemplate, {
          attached,
          documentName: envelope.title,
          assetBaseUrl,
          owner: true,
          signedPdfLink: signedPdfLink(),
          downloadLink: documentOwnerDownloadLink,
        });

      await sendMail({
        to: [
          {
            name: owner.name || "",
            address: owner.email,
          },
        ],
        subject,
        react: template(true),
        onAttachmentsTooLarge: async () => template(false),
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
            estateId,
            type: "email",
            count: 1,
          });
        }

        const downloadLink = `${getAppUrl()}/sign/${recipient.token}/complete`;

        const template = (attached: boolean) =>
          createElement(DocumentCompletedEmailTemplate, {
            attached,
            documentName: envelope.title,
            assetBaseUrl,
            signedPdfLink: signedPdfLink(recipient.token),
            downloadLink,
          });

        await sendMail({
          to: [
            {
              name: recipient.name,
              address: recipient.email,
            },
          ],
          subject,
          react: template(true),
          onAttachmentsTooLarge: async () => template(false),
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
