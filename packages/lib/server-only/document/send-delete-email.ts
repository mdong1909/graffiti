import { db } from "@graffiti/db";
import { envelopes } from "@graffiti/db/schema";
import { DocumentSuperDeleteEmailTemplate } from "@graffiti/email/templates/document-super-delete";
import { eq } from "drizzle-orm";
import { createElement } from "react";

import { sendMail } from "@graffiti/email/mailer";
import { getAppUrl } from "../../constants/app";
import { AppError, AppErrorCode } from "../../errors/app-error";
import { extractDerivedDocumentEmailSettings } from "../../types/document-email";
import { getEmailContext } from "../email/get-email-context";

export interface SendDeleteEmailOptions {
  envelopeId: string;
  reason: string;
}

// Note: Currently only sent by Admin function
export const sendDeleteEmail = async ({ envelopeId, reason }: SendDeleteEmailOptions) => {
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
    },
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Document not found",
    });
  }

  const isDocumentDeletedEmailEnabled = extractDerivedDocumentEmailSettings(
    envelope.documentMeta,
  ).documentDeleted;

  if (!isDocumentDeletedEmailEnabled) {
    return;
  }

  const { branding } = await getEmailContext({
    emailType: "INTERNAL",
    source: {
      type: "team",
      teamId: envelope.teamId,
    },
    meta: envelope.documentMeta,
  });

  const { email, name } = envelope.user;

  const assetBaseUrl = getAppUrl() || "http://localhost:3000";

  const template = createElement(DocumentSuperDeleteEmailTemplate, {
    documentName: envelope.title,
    reason,
    assetBaseUrl,
  });

  await sendMail({
    to: {
      address: email,
      name: name || "",
    },
    subject: "Document Deleted!",
    react: template,
    branding,
  });
};
